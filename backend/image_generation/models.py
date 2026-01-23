from django.db import models
from django.contrib.auth.models import User


class GeneratedImage(models.Model):
    """Store generated images with metadata"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='generated_images')
    prompt = models.TextField()
    negative_prompt = models.TextField(blank=True, default='')
    image_data = models.TextField()  # Base64 encoded image data
    created_at = models.DateTimeField(auto_now_add=True)
    job_id = models.CharField(max_length=255, unique=True, null=True, blank=True)
    
    class Meta:
        ordering = ['-created_at']  # Most recent first
        indexes = [
            models.Index(fields=['-created_at']),
            models.Index(fields=['user', '-created_at']),
        ]
    
    def __str__(self):
        return f"Image by {self.user.username} - {self.created_at.strftime('%Y-%m-%d %H:%M')}"
