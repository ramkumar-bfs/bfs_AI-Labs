const AboutSection = () => {
  // ComfyUI workflow image URL
  const workflowImageUrl = "https://www.keyvalue.systems/blog/content/images/2025/03/Blog--3-.webp";
  
  return (
    <section className="about-section">
      <div className="about-content">
        <h2>About This Platform</h2>
        
        <div className="about-text-block workflow-integration-block">
          <div className="workflow-content">
            <div className="workflow-text">
              <h3>ComfyUI Workflow Integration</h3>
              <p>
                This platform leverages the power of <strong>ComfyUI</strong>, a powerful and 
                flexible node-based interface for creating and executing complex AI workflows. 
                ComfyUI allows us to build sophisticated image generation pipelines using a 
                visual, modular approach where each component (node) performs a specific function 
                in the processing chain.
              </p>
            </div>
            <div className="workflow-image-wrapper">
              <div className="workflow-image-container">
                <img
                  src={workflowImageUrl}
                  alt="ComfyUI Workflow Integration"
                  className="workflow-image"
                  onError={(e) => {
                    // Show placeholder if image fails to load
                    e.target.style.display = 'none';
                    const container = e.target.parentElement;
                    if (container && !container.querySelector('.image-placeholder')) {
                      const placeholder = document.createElement('div');
                      placeholder.className = 'image-placeholder';
                      placeholder.textContent = 'ComfyUI Workflow Diagram';
                      container.appendChild(placeholder);
                    }
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="about-text-block">
          <h3>Workflow-Based Processing</h3>
          <p>
            Every image generation task is executed through carefully designed workflows 
            that define the entire process from prompt input to final image output. These 
            workflows can include multiple stages such as text encoding, model loading, 
            image generation, post-processing, and output formatting. The modular nature 
            of ComfyUI workflows allows for easy customization and optimization of each 
            step in the pipeline.
          </p>
        </div>

        <div className="about-text-block">
          <h3>Fully Offline Operation</h3>
          <p>
            All processing happens entirely <strong>offline</strong> on local infrastructure. 
            This means:
          </p>
          <ul className="feature-list">
            <li>No data is sent to external cloud services</li>
            <li>All AI models are stored and run locally</li>
            <li>Complete privacy and data security</li>
            <li>No dependency on internet connectivity for processing</li>
            <li>Full control over the entire generation pipeline</li>
          </ul>
        </div>

        <div className="about-text-block">
          <h3>Local Model Storage</h3>
          <p>
            All AI models, including text encoders, diffusion models, and any supporting 
            neural networks, are stored locally on the server. This ensures fast access 
            times, eliminates external API costs, and provides complete independence from 
            third-party services. The models are loaded directly into memory when needed 
            for processing.
          </p>
        </div>

        <div className="about-text-block">
          <h3>Workflow Capabilities</h3>
          <p>
            The platform supports various workflow types including:
          </p>
          <ul className="feature-list">
            <li><strong>Text-to-Image Generation:</strong> Convert text prompts into high-quality images</li>
            <li><strong>Image Processing:</strong> Apply various transformations and enhancements</li>
            <li><strong>Batch Processing:</strong> Handle multiple requests efficiently</li>
            <li><strong>Custom Workflows:</strong> Extensible architecture for adding new capabilities</li>
          </ul>
        </div>

        <div className="about-text-block">
          <h3>Technical Architecture</h3>
          <p>
            Built on a Django backend with React frontend, this platform provides a 
            modern, responsive interface for interacting with ComfyUI workflows. The 
            backend manages workflow execution, progress tracking, and result delivery, 
            while the frontend offers an intuitive user experience for submitting prompts 
            and viewing generated content.
          </p>
        </div>
      </div>
    </section>
  )
}

export default AboutSection
