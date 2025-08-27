/**
 * RDI (Remove Duplicate Images) - Main Application Class
 * Handles directory management, duplicate scanning, and file deletion
 */
class RDIApp {
    constructor() {
        // Application state
        this.directories = [];
        this.duplicateGroups = [];
        this.selectedFiles = new Set();
        this.currentSection = 'directory-section';
        
        // Initialize the application
        this.initializeEventListeners();
        this.updateUI();
    }

    /**
     * Initialize all event listeners for the application
     */
    initializeEventListeners() {
        // Directory management
        document.getElementById('add-directory').addEventListener('click', () => this.addDirectory());
        document.getElementById('directory-path').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addDirectory();
        });

        // Scanning
        document.getElementById('scan-btn').addEventListener('click', () => this.scanForDuplicates());

        // Results controls
        document.getElementById('select-all').addEventListener('click', () => this.selectAll());
        document.getElementById('select-none').addEventListener('click', () => this.selectNone());
        document.getElementById('select-suggested').addEventListener('click', () => this.selectSuggested());
        document.getElementById('delete-selected').addEventListener('click', () => this.showDeleteModal());

        // Navigation
        document.getElementById('new-scan').addEventListener('click', () => this.resetToDirectorySelection());
        document.getElementById('scan-again').addEventListener('click', () => this.resetToDirectorySelection());

        // Modal controls
        document.getElementById('modal-close').addEventListener('click', () => this.hideDeleteModal());
        document.getElementById('cancel-delete').addEventListener('click', () => this.hideDeleteModal());
        document.getElementById('confirm-delete').addEventListener('click', () => this.deleteSelectedFiles());
        document.getElementById('preview-close').addEventListener('click', () => this.hidePreviewModal());

        // Close modals when clicking outside
        document.getElementById('delete-modal').addEventListener('click', (e) => {
            if (e.target.id === 'delete-modal') this.hideDeleteModal();
        });
        document.getElementById('preview-modal').addEventListener('click', (e) => {
            if (e.target.id === 'preview-modal') this.hidePreviewModal();
        });
    }
    // ===== DIRECTORY MANAGEMENT =====
    
    /**
     * Add a directory path to the scanning list
     */
    addDirectory() {
        const input = document.getElementById('directory-path');
        const path = input.value.trim();

        if (!path) {
            this.showNotification('Please enter a directory path', 'error');
            return;
        }

        if (this.directories.includes(path)) {
            this.showNotification('Directory already added', 'warning');
            return;
        }

        this.directories.push(path);
        input.value = '';
        this.updateDirectoryList();
        this.updateUI();
    }

    /**
     * Remove a directory from the scanning list
     * @param {string} path - Directory path to remove
     */
    removeDirectory(path) {
        const index = this.directories.indexOf(path);
        if (index > -1) {
            this.directories.splice(index, 1);
            this.updateDirectoryList();
            this.updateUI();
        }
    }

    /**
     * Update the UI display of directory list
     */
    updateDirectoryList() {
        const container = document.getElementById('directory-list');
        container.innerHTML = '';

        this.directories.forEach(directory => {
            const item = document.createElement('div');
            item.className = 'directory-item';
            item.innerHTML = `
                <span class="directory-path">${this.escapeHtml(directory)}</span>
                <button class="remove-directory" onclick="app.removeDirectory('${this.escapeHtml(directory).replace(/'/g, "\\'")}')">
                    Remove
                </button>
            `;
            container.appendChild(item);
        });
    }

    // ===== SCANNING FUNCTIONALITY =====
    
    /**
     * Main function to scan directories for duplicate images
     */
    async scanForDuplicates() {
        if (this.directories.length === 0) {
            this.showNotification('Please add at least one directory', 'error');
            return;
        }

        this.showSection('loading-section');
        this.updateLoadingProgress(0, 'Preparing to scan directories...');

        try {
            // First, validate directories
            this.updateLoadingProgress(25, 'Validating directories...');
            
            const scanResponse = await fetch('/api/scan-directories', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ directories: this.directories })
            });

            if (!scanResponse.ok) {
                const error = await scanResponse.json();
                throw new Error(error.error || 'Failed to scan directories');
            }

            // Then find duplicates
            this.updateLoadingProgress(50, 'Scanning for duplicate images...');
            
            const duplicatesResponse = await fetch('/api/find-duplicates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ directories: this.directories })
            });

            if (!duplicatesResponse.ok) {
                const error = await duplicatesResponse.json();
                throw new Error(error.error || 'Failed to find duplicates');
            }

            const duplicatesData = await duplicatesResponse.json();
            this.duplicateGroups = duplicatesData.duplicateGroups || [];

            this.updateLoadingProgress(100, 'Analysis complete!');

            // Show results or no results
            setTimeout(() => {
                if (this.duplicateGroups.length === 0) {
                    this.showSection('no-results-section');
                } else {
                    this.displayResults();
                    this.showSection('results-section');
                }
            }, 500);

        } catch (error) {
            console.error('Error scanning for duplicates:', error);
            this.showNotification(`Error: ${error.message}`, 'error');
            this.showSection('directory-section');
        }
    }

    /**
     * Update the loading progress bar and text
     * @param {number} percentage - Progress percentage (0-100)
     * @param {string} text - Progress text to display
     */
    updateLoadingProgress(percentage, text) {
        const progressFill = document.getElementById('progress-fill');
        const loadingText = document.getElementById('loading-text');
        
        progressFill.style.width = `${percentage}%`;
        loadingText.textContent = text;
    }

    // ===== RESULTS DISPLAY =====
    
    /**
     * Display the duplicate scan results
     */
    async displayResults() {
        const container = document.getElementById('duplicate-groups');
        container.innerHTML = '';

        // Update stats
        const totalDuplicates = this.duplicateGroups.reduce((sum, group) => sum + group.files.length, 0);
        const totalGroups = this.duplicateGroups.length;
        const potentialSavings = this.calculatePotentialSavings();

        document.getElementById('total-duplicates').textContent = totalDuplicates;
        document.getElementById('total-groups').textContent = totalGroups;
        document.getElementById('potential-savings').textContent = this.formatFileSize(potentialSavings);

        // Display each group
        for (let i = 0; i < this.duplicateGroups.length; i++) {
            const group = this.duplicateGroups[i];
            const groupElement = await this.createDuplicateGroupElement(group, i);
            container.appendChild(groupElement);
        }

        this.updateSelectedCount();
    }

    /**
     * Create a DOM element for a duplicate group
     * @param {Object} group - Group of duplicate files
     * @param {number} groupIndex - Index of the group
     * @returns {HTMLElement} Group element
     */
    async createDuplicateGroupElement(group, groupIndex) {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'duplicate-group';

        const totalSize = group.files.reduce((sum, file) => sum + file.size, 0);
        
        groupDiv.innerHTML = `
            <div class="group-header">
                <div class="group-title">Duplicate Group ${groupIndex + 1}</div>
                <div class="group-info">
                    ${group.count} identical images • Total size: ${this.formatFileSize(totalSize)}
                </div>
            </div>
            <div class="group-images" id="group-${groupIndex}">
                <!-- Images will be loaded here -->
            </div>
        `;

        const imagesContainer = groupDiv.querySelector(`#group-${groupIndex}`);
        
        // Load images for this group
        for (let j = 0; j < group.files.length; j++) {
            const file = group.files[j];
            const imageElement = await this.createImageElement(file, j === 0);
            imagesContainer.appendChild(imageElement);
        }

        return groupDiv;
    }

    /**
     * Create a DOM element for an individual image
     * @param {Object} file - File information
     * @param {boolean} isFirst - Whether this is the first (keep) image
     * @returns {HTMLElement} Image element
     */
    async createImageElement(file, isFirst = false) {
        const imageDiv = document.createElement('div');
        imageDiv.className = `image-item ${!isFirst ? 'suggested-delete' : ''}`;

        // Create checkbox
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'image-checkbox';
        checkbox.value = file.path;
        checkbox.checked = !isFirst; // Suggest deleting all but the first (largest) image
        
        if (checkbox.checked) {
            this.selectedFiles.add(file.path);
            imageDiv.classList.add('selected');
        }

        checkbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                this.selectedFiles.add(file.path);
                imageDiv.classList.add('selected');
            } else {
                this.selectedFiles.delete(file.path);
                imageDiv.classList.remove('selected');
            }
            this.updateSelectedCount();
        });

        // Create preview image
        const previewImg = document.createElement('img');
        previewImg.className = 'image-preview';
        previewImg.alt = file.name;
        previewImg.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDEwMCAxMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiBmaWxsPSIjRjhGOUZBIi8+CjxwYXRoIGQ9Ik01MCA0MEw2MCA1MEg1NVY2MEg0NVY1MEg0MEw1MCA0MFoiIGZpbGw9IiM2QzcwN0QiLz4KPC9zdmc+';
        
        // Load actual image preview
        this.loadImagePreview(file.path).then(imageData => {
            if (imageData) {
                previewImg.src = imageData;
            }
        });

        previewImg.addEventListener('click', () => this.showImagePreview(file));

        // Create image info
        const infoDiv = document.createElement('div');
        infoDiv.className = 'image-info';
        
        const nameSpan = document.createElement('div');
        nameSpan.className = 'image-name';
        nameSpan.textContent = file.name;
        nameSpan.addEventListener('click', () => this.showImagePreview(file));

        const detailsDiv = document.createElement('div');
        detailsDiv.className = 'image-details';
        detailsDiv.innerHTML = `
            <div class="image-path">${this.escapeHtml(file.path)}</div>
            <div>Size: ${this.formatFileSize(file.size)}</div>
            <div>Modified: ${new Date(file.modified).toLocaleDateString()}</div>
        `;

        infoDiv.appendChild(nameSpan);
        infoDiv.appendChild(detailsDiv);

        imageDiv.appendChild(checkbox);
        imageDiv.appendChild(previewImg);
        imageDiv.appendChild(infoDiv);

        return imageDiv;
    }

    /**
     * Load image preview from server
     * @param {string} imagePath - Path to the image file
     * @returns {string|null} Base64 image data or null
     */
    async loadImagePreview(imagePath) {
        try {
            const response = await fetch(`/api/image-preview?filepath=${encodeURIComponent(imagePath)}`);
            if (response.ok) {
                const data = await response.json();
                return data.imageData;
            }
        } catch (error) {
            console.error('Failed to load image preview:', error);
        }
        return null;
    }

    // ===== MODAL FUNCTIONALITY =====
    
    /**
     * Show image preview in modal
     * @param {Object} file - File information
     */
    async showImagePreview(file) {
        const modal = document.getElementById('preview-modal');
        const titleElement = document.getElementById('preview-title');
        const imageElement = document.getElementById('preview-image');
        const infoElement = document.getElementById('preview-info');

        titleElement.textContent = file.name;
        imageElement.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDIwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIyMDAiIGhlaWdodD0iMjAwIiBmaWxsPSIjRjhGOUZBIi8+CjxwYXRoIGQ9Ik0xMDAgODBMMTIwIDEwMEgxMTBWMTIwSDkwVjEwMEg4MEwxMDAgODBaIiBmaWxsPSIjNkM3NTdEIi8+Cjx0ZXh0IHg9IjEwMCIgeT0iMTUwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSIjNkM3NTdEIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTIiPkxvYWRpbmcuLi48L3RleHQ+Cjwvc3ZnPg==';
        
        infoElement.innerHTML = `
            <h4>File Information</h4>
            <p><strong>Name:</strong> ${this.escapeHtml(file.name)}</p>
            <p><strong>Path:</strong> ${this.escapeHtml(file.path)}</p>
            <p><strong>Size:</strong> ${this.formatFileSize(file.size)}</p>
            <p><strong>Modified:</strong> ${new Date(file.modified).toLocaleString()}</p>
        `;

        modal.classList.add('active');

        // Load full-size preview
        const imageData = await this.loadImagePreview(file.path);
        if (imageData) {
            imageElement.src = imageData;
        }
    }

    /**
     * Hide the image preview modal
     */
    hidePreviewModal() {
        const modal = document.getElementById('preview-modal');
        modal.classList.remove('active');
    }

    // ===== SELECTION CONTROLS =====
    
    /**
     * Select all images for deletion
     */
    selectAll() {
        const checkboxes = document.querySelectorAll('.image-checkbox');
        checkboxes.forEach(checkbox => {
            checkbox.checked = true;
            this.selectedFiles.add(checkbox.value);
            checkbox.closest('.image-item').classList.add('selected');
        });
        this.updateSelectedCount();
    }

    /**
     * Deselect all images
     */
    selectNone() {
        const checkboxes = document.querySelectorAll('.image-checkbox');
        checkboxes.forEach(checkbox => {
            checkbox.checked = false;
            this.selectedFiles.delete(checkbox.value);
            checkbox.closest('.image-item').classList.remove('selected');
        });
        this.selectedFiles.clear();
        this.updateSelectedCount();
    }

    /**
     * Select only the suggested images for deletion (keeps largest in each group)
     */
    selectSuggested() {
        const checkboxes = document.querySelectorAll('.image-checkbox');
        checkboxes.forEach(checkbox => {
            const imageItem = checkbox.closest('.image-item');
            const isSuggested = imageItem.classList.contains('suggested-delete');
            
            checkbox.checked = isSuggested;
            
            if (isSuggested) {
                this.selectedFiles.add(checkbox.value);
                imageItem.classList.add('selected');
            } else {
                this.selectedFiles.delete(checkbox.value);
                imageItem.classList.remove('selected');
            }
        });
        this.updateSelectedCount();
    }

    /**
     * Update the selected files count in UI
     */
    updateSelectedCount() {
        const count = this.selectedFiles.size;
        document.getElementById('selected-count').textContent = count;
        document.getElementById('delete-selected').disabled = count === 0;
    }

    // ===== DELETE FUNCTIONALITY =====
    
    /**
     * Show confirmation modal before deleting files
     */
    showDeleteModal() {
        if (this.selectedFiles.size === 0) {
            this.showNotification('No files selected for deletion', 'warning');
            return;
        }

        const modal = document.getElementById('delete-modal');
        const countElement = document.getElementById('delete-count');
        const listElement = document.getElementById('deletion-list');

        countElement.textContent = this.selectedFiles.size;
        
        listElement.innerHTML = '';
        Array.from(this.selectedFiles).forEach(filePath => {
            const item = document.createElement('div');
            item.className = 'deletion-item';
            item.textContent = filePath;
            listElement.appendChild(item);
        });

        modal.classList.add('active');
    }

    /**
     * Hide the delete confirmation modal
     */
    hideDeleteModal() {
        const modal = document.getElementById('delete-modal');
        modal.classList.remove('active');
    }

    /**
     * Delete the selected files from the filesystem
     */
    async deleteSelectedFiles() {
        if (this.selectedFiles.size === 0) return;

        this.hideDeleteModal();
        this.showSection('loading-section');
        this.updateLoadingProgress(0, 'Deleting selected files...');

        try {
            const filesToDelete = Array.from(this.selectedFiles);
            
            const response = await fetch('/api/delete-files', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filePaths: filesToDelete })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to delete files');
            }

            const result = await response.json();
            this.updateLoadingProgress(100, 'Deletion complete!');

            // Show results
            setTimeout(() => {
                this.showNotification(
                    `Successfully deleted ${result.deletedCount} files` +
                    (result.failedCount > 0 ? ` (${result.failedCount} failed)` : ''),
                    result.failedCount > 0 ? 'warning' : 'success'
                );

                // Remove deleted files from the display and rescan
                this.selectedFiles.clear();
                this.scanForDuplicates();
            }, 1000);

        } catch (error) {
            console.error('Error deleting files:', error);
            this.showNotification(`Error deleting files: ${error.message}`, 'error');
            this.showSection('results-section');
        }
    }

    // ===== UTILITY FUNCTIONS =====
    
    /**
     * Calculate potential disk space savings from deleting duplicates
     * @returns {number} Bytes that could be saved
     */
    calculatePotentialSavings() {
        let savings = 0;
        this.duplicateGroups.forEach(group => {
            // Calculate savings as all files except the largest one
            if (group.files.length > 1) {
                const sortedFiles = [...group.files].sort((a, b) => b.size - a.size);
                for (let i = 1; i < sortedFiles.length; i++) {
                    savings += sortedFiles[i].size;
                }
            }
        });
        return savings;
    }

    /**
     * Reset the application to directory selection screen
     */
    resetToDirectorySelection() {
        this.duplicateGroups = [];
        this.selectedFiles.clear();
        this.showSection('directory-section');
    }

    /**
     * Show a specific section and hide others
     * @param {string} sectionId - ID of the section to show
     */
    showSection(sectionId) {
        // Hide all sections
        document.querySelectorAll('.section').forEach(section => {
            section.classList.remove('active');
        });

        // Show target section
        document.getElementById(sectionId).classList.add('active');
        this.currentSection = sectionId;
    }

    /**
     * Update UI elements based on current state
     */
    updateUI() {
        const scanBtn = document.getElementById('scan-btn');
        scanBtn.disabled = this.directories.length === 0;
    }

    /**
     * Format file size in bytes to human readable format
     * @param {number} bytes - File size in bytes
     * @returns {string} Formatted size string
     */
    formatFileSize(bytes) {
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        if (bytes === 0) return '0 Bytes';
        
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        const size = (bytes / Math.pow(1024, i)).toFixed(2);
        
        return `${size} ${sizes[i]}`;
    }

    /**
     * Escape HTML to prevent XSS attacks
     * @param {string} text - Text to escape
     * @returns {string} HTML-escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Show a toast notification to the user
     * @param {string} message - Message to display
     * @param {string} type - Notification type (success, error, warning, info)
     */
    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            color: white;
            font-weight: 600;
            z-index: 10000;
            opacity: 0;
            transform: translateX(100%);
            transition: all 0.3s ease;
            max-width: 300px;
            word-wrap: break-word;
        `;

        // Set background color based on type
        switch (type) {
            case 'success':
                notification.style.backgroundColor = '#28a745';
                break;
            case 'error':
                notification.style.backgroundColor = '#dc3545';
                break;
            case 'warning':
                notification.style.backgroundColor = '#ffc107';
                notification.style.color = '#333';
                break;
            default:
                notification.style.backgroundColor = '#667eea';
        }

        notification.textContent = message;
        document.body.appendChild(notification);

        // Animate in
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        }, 100);

        // Auto remove after 5 seconds
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 5000);

        // Click to close
        notification.addEventListener('click', () => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        });
    }
}

// ===== APPLICATION INITIALIZATION =====

/**
 * Global app instance
 */
let app;

/**
 * Initialize the application when the page loads
 */
document.addEventListener('DOMContentLoaded', () => {
    app = new RDIApp();
});

/**
 * Handle page unload events to warn about unsaved changes
 */
window.addEventListener('beforeunload', (e) => {
    if (app && app.selectedFiles && app.selectedFiles.size > 0) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
    }
});
