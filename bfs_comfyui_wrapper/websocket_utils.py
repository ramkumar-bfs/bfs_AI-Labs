# Default Imports
import json
import threading

# 3rd Party Imports
from websocket import WebSocketApp

# Local Imports
from .utils import read_workflow


class ComfyUIMonitor:
    def __init__(self, websocker_endpoint, client_id, workflow_name):
        self._websocket_endpoint = websocker_endpoint

        self._workflow_name = workflow_name
        self._workflow_json = read_workflow(self._workflow_name)
        self.total_nodes = len(self._workflow_json)

        # Runtime state
        self.queue_status = False
        self.error = None
        self.completed_nodes = 0
        self.current_node = None
        self.sampler_progress = 0.0
        self.total_progress = 0.0
        self.finished = False

        # Internals
        self._lock = threading.Lock()
        self._thread = None
        self.ws = None

    # ---------------- WebSocket callbacks ---------------- #

    def _on_open(self, ws):
        print(f"🟢 Connected to ComfyUI: {self._websocket_endpoint}")

    def _on_message(self, ws, message):
        msg = json.loads(message)
        message_type = msg.get("type")
        with self._lock:
            if message_type == "status":
                queue = msg["data"]["status"]["exec_info"]["queue_remaining"]
                if not queue:
                    self.finished = True
                    self.total_progress = 100
                    self._terminate_safe()
                    return
                self.queue_status = True

            if message_type == "executing":
                self.queue_status = False
                node = msg["data"]["node"]

                # Execution finished
                if node is None:
                    self.finished = True
                    self.total_progress = 100.0
                    self._terminate_safe()
                    return

                if self.current_node not in (None, node):
                    self.completed_nodes += 1

                self.current_node = node

            elif message_type == "progress":
                self.queue_status = False
                value = msg["data"]["value"]
                maxv = msg["data"]["max"]
                self.sampler_progress = value / maxv

            # Update total progress
            self.total_progress = min(
                100.0,
                ((self.completed_nodes + self.sampler_progress) / self.total_nodes) * 100,
            )

    def _on_error(self, ws, error):
        print("WebSocket error:", error)

        with self._lock:
            self.error = str(error)

        # Reconnect only if not finished
        if not self.finished:
            self.stop()
            threading.Timer(2, self.start).start()
        else:
            self._terminate_safe()

    def _on_close(self, ws, code, message):
        print(f"🔴 WebSocket closed ({code}): {message}")

    # ---------------- Lifecycle helpers ---------------- #

    def _terminate_safe(self):
        """Safely close WebSocket without deadlocks"""
        threading.Timer(0.1, self.stop).start()

    def start(self):
        """Start WebSocket in background thread"""
        self.ws = WebSocketApp(
            self._websocket_endpoint,
            on_open=self._on_open,
            on_message=self._on_message,
            on_error=self._on_error,
            on_close=self._on_close,
        )

        self._thread = threading.Thread(
            target=self.ws.run_forever,
            kwargs={"ping_interval": 30, "ping_timeout": 10},
            daemon=True,
        )
        self._thread.start()

    def stop(self):
        """Close WebSocket cleanly"""
        if self.ws and self.ws.sock and self.ws.sock.connected:
            self.ws.close()

    # ---------------- Public API ---------------- #

    def get_status(self):
        """Thread-safe snapshot for external callers"""
        with self._lock:
            return {
                "workflow": self._workflow_name,
                "queue_status": self.queue_status,
                "current_node": self.current_node,
                "completed_nodes": self.completed_nodes,
                "total_nodes": self.total_nodes,
                "total_progress": round(self.total_progress, 2),
                "finished": self.finished,
                "error": self.error,
            }

    def wait(self, timeout=5):
        """Optional: wait for thread to exit (call ONLY from main thread)"""
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=timeout)
