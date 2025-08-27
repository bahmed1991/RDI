const fs = require('fs-extra');
const path = require('path');

class FileManager {
    constructor() {
        this.deletedFiles = [];
        this.failedDeletions = [];
    }

    /**
     * Safely delete multiple files
     * @param {Array<string>} filePaths - Array of file paths to delete
     * @returns {Array<Object>} Array of deletion results
     */
    async deleteFiles(filePaths) {
        const results = [];
        
        for (const filePath of filePaths) {
            try {
                const result = await this.deleteFile(filePath);
                results.push(result);
            } catch (error) {
                console.error(`Error deleting ${filePath}:`, error.message);
                results.push({
                    path: filePath,
                    success: false,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        }
        
        // Update tracking arrays
        const successful = results.filter(r => r.success);
        const failed = results.filter(r => !r.success);
        
        this.deletedFiles.push(...successful);
        this.failedDeletions.push(...failed);
        
        return results;
    }

    /**
     * Safely delete a single file
     * @param {string} filePath - Path to the file to delete
     * @returns {Object} Deletion result
     */
    async deleteFile(filePath) {
        try {
            // Validate file path
            if (!filePath || typeof filePath !== 'string') {
                throw new Error('Invalid file path provided');
            }

            // Normalize the path
            const normalizedPath = path.normalize(filePath);

            // Check if file exists
            if (!await fs.pathExists(normalizedPath)) {
                throw new Error('File does not exist');
            }

            // Get file stats before deletion
            const stats = await fs.stat(normalizedPath);
            if (!stats.isFile()) {
                throw new Error('Path is not a file');
            }

            // Additional safety check - ensure it's an image file
            if (!this.isImageFile(normalizedPath)) {
                throw new Error('File is not a supported image format');
            }

            // Store file info before deletion
            const fileInfo = {
                path: normalizedPath,
                name: path.basename(normalizedPath),
                size: stats.size,
                modified: stats.mtime
            };

            // Perform the deletion
            await fs.unlink(normalizedPath);

            // Verify deletion was successful
            if (await fs.pathExists(normalizedPath)) {
                throw new Error('File still exists after deletion attempt');
            }

            console.log(`Successfully deleted: ${normalizedPath}`);

            return {
                path: normalizedPath,
                success: true,
                fileInfo: fileInfo,
                timestamp: new Date().toISOString()
            };

        } catch (error) {
            console.error(`Failed to delete ${filePath}:`, error.message);
            return {
                path: filePath,
                success: false,
                error: error.message,
                timestamp: new Date().toISOString()
            };
        }
    }

    /**
     * Move file to trash/recycle bin (alternative to permanent deletion)
     * @param {string} filePath - Path to the file to move to trash
     * @returns {Object} Move result
     */
    async moveToTrash(filePath) {
        try {
            // Create a trash directory if it doesn't exist
            const trashDir = path.join(process.cwd(), '.trash');
            await fs.ensureDir(trashDir);

            const fileName = path.basename(filePath);
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const trashPath = path.join(trashDir, `${timestamp}_${fileName}`);

            // Move the file to trash instead of deleting
            await fs.move(filePath, trashPath);

            console.log(`Moved to trash: ${filePath} -> ${trashPath}`);

            return {
                path: filePath,
                success: true,
                trashPath: trashPath,
                action: 'moved_to_trash',
                timestamp: new Date().toISOString()
            };

        } catch (error) {
            console.error(`Failed to move to trash ${filePath}:`, error.message);
            return {
                path: filePath,
                success: false,
                error: error.message,
                action: 'move_to_trash_failed',
                timestamp: new Date().toISOString()
            };
        }
    }

    /**
     * Restore files from trash
     * @param {Array<string>} trashPaths - Array of trash file paths
     * @returns {Array<Object>} Array of restore results
     */
    async restoreFromTrash(trashPaths) {
        const results = [];

        for (const trashPath of trashPaths) {
            try {
                // Extract original filename from trash filename
                const fileName = path.basename(trashPath);
                const originalName = fileName.substring(fileName.indexOf('_') + 1);
                
                // This is a simplified restore - in a real app, you'd want to store
                // the original path information
                const restorePath = path.join(process.cwd(), 'restored', originalName);
                await fs.ensureDir(path.dirname(restorePath));
                
                await fs.move(trashPath, restorePath);
                
                results.push({
                    trashPath: trashPath,
                    restorePath: restorePath,
                    success: true,
                    timestamp: new Date().toISOString()
                });

            } catch (error) {
                results.push({
                    trashPath: trashPath,
                    success: false,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        }

        return results;
    }

    /**
     * Check if file is a supported image format
     * @param {string} filePath - File path to check
     * @returns {boolean} True if supported image format
     */
    isImageFile(filePath) {
        const supportedFormats = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff'];
        const ext = path.extname(filePath).toLowerCase();
        return supportedFormats.includes(ext);
    }

    /**
     * Get deletion statistics
     * @returns {Object} Statistics about deletions
     */
    getDeletionStats() {
        const totalDeleted = this.deletedFiles.length;
        const totalFailed = this.failedDeletions.length;
        const totalSizeSaved = this.deletedFiles.reduce((sum, file) => 
            sum + (file.fileInfo?.size || 0), 0);

        return {
            totalDeleted,
            totalFailed,
            totalSizeSaved,
            formattedSizeSaved: this.formatFileSize(totalSizeSaved),
            deletedFiles: this.deletedFiles,
            failedDeletions: this.failedDeletions
        };
    }

    /**
     * Clear deletion history
     */
    clearHistory() {
        this.deletedFiles = [];
        this.failedDeletions = [];
    }

    /**
     * Validate file path for security
     * @param {string} filePath - File path to validate
     * @returns {boolean} True if path is valid and safe
     */
    validateFilePath(filePath) {
        try {
            const normalized = path.normalize(filePath);
            
            // Check for path traversal attempts
            if (normalized.includes('..')) {
                return false;
            }

            // Check if path is absolute (safer)
            if (!path.isAbsolute(normalized)) {
                return false;
            }

            // Additional security checks can be added here
            return true;

        } catch (error) {
            return false;
        }
    }

    /**
     * Format file size in human readable format
     * @param {number} bytes - Size in bytes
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
     * Create backup of files before deletion
     * @param {Array<string>} filePaths - Array of file paths to backup
     * @param {string} backupDir - Directory to store backups
     * @returns {Array<Object>} Array of backup results
     */
    async createBackup(filePaths, backupDir = path.join(process.cwd(), '.backup')) {
        const results = [];
        
        await fs.ensureDir(backupDir);
        
        for (const filePath of filePaths) {
            try {
                const fileName = path.basename(filePath);
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const backupPath = path.join(backupDir, `${timestamp}_${fileName}`);
                
                await fs.copy(filePath, backupPath);
                
                results.push({
                    originalPath: filePath,
                    backupPath: backupPath,
                    success: true,
                    timestamp: new Date().toISOString()
                });
                
            } catch (error) {
                results.push({
                    originalPath: filePath,
                    success: false,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        }
        
        return results;
    }
}

module.exports = FileManager;
