const fs = require('fs-extra');
const path = require('path');
const sharp = require('sharp');
const imageHash = require('image-hash');
const { promisify } = require('util');

class ImageProcessor {
    constructor() {
        this.supportedFormats = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff'];
        this.imageHashes = new Map();
    }

    /**
     * Scan directories recursively for image files
     * @param {Array<string>} directories - Array of directory paths
     * @returns {Array<Object>} Array of image file objects
     */
    async scanDirectories(directories) {
        const imageFiles = [];
        
        for (const directory of directories) {
            const files = await this.scanDirectory(directory);
            imageFiles.push(...files);
        }
        
        return imageFiles;
    }

    /**
     * Recursively scan a single directory for image files
     * @param {string} dirPath - Directory path to scan
     * @returns {Array<Object>} Array of image file objects
     */
    async scanDirectory(dirPath) {
        const imageFiles = [];
        
        try {
            const items = await fs.readdir(dirPath, { withFileTypes: true });
            
            for (const item of items) {
                const fullPath = path.join(dirPath, item.name);
                
                if (item.isDirectory()) {
                    // Recursively scan subdirectories
                    const subDirFiles = await this.scanDirectory(fullPath);
                    imageFiles.push(...subDirFiles);
                } else if (item.isFile() && this.isImageFile(item.name)) {
                    // Get file stats
                    const stats = await fs.stat(fullPath);
                    
                    imageFiles.push({
                        path: fullPath,
                        name: item.name,
                        directory: dirPath,
                        size: stats.size,
                        modified: stats.mtime,
                        extension: path.extname(item.name).toLowerCase()
                    });
                }
            }
        } catch (error) {
            console.error(`Error scanning directory ${dirPath}:`, error.message);
        }
        
        return imageFiles;
    }

    /**
     * Check if file is a supported image format
     * @param {string} filename - File name to check
     * @returns {boolean} True if supported image format
     */
    isImageFile(filename) {
        const ext = path.extname(filename).toLowerCase();
        return this.supportedFormats.includes(ext);
    }

    /**
     * Find duplicate images across directories
     * @param {Array<string>} directories - Array of directory paths
     * @returns {Array<Object>} Array of duplicate groups
     */
    async findDuplicates(directories) {
        console.log('Starting duplicate detection...');
        
        // First, scan all directories for images
        const imageFiles = await this.scanDirectories(directories);
        console.log(`Found ${imageFiles.length} image files`);
        
        if (imageFiles.length === 0) {
            return [];
        }

        // Calculate hashes for all images
        const hashPromises = imageFiles.map(async (file) => {
            try {
                const hash = await this.calculateImageHash(file.path);
                return { file, hash };
            } catch (error) {
                console.error(`Error processing ${file.path}:`, error.message);
                return null;
            }
        });

        const hashResults = await Promise.all(hashPromises);
        const validHashes = hashResults.filter(result => result !== null);

        // Group images by hash
        const hashGroups = new Map();
        
        for (const { file, hash } of validHashes) {
            if (!hashGroups.has(hash)) {
                hashGroups.set(hash, []);
            }
            hashGroups.get(hash).push(file);
        }

        // Filter out single images (no duplicates)
        const duplicateGroups = [];
        for (const [hash, files] of hashGroups) {
            if (files.length > 1) {
                // Sort files by size (larger first) and then by path
                files.sort((a, b) => {
                    if (b.size !== a.size) {
                        return b.size - a.size;
                    }
                    return a.path.localeCompare(b.path);
                });

                duplicateGroups.push({
                    hash,
                    files,
                    count: files.length,
                    totalSize: files.reduce((sum, file) => sum + file.size, 0)
                });
            }
        }

        // Sort duplicate groups by number of files (most duplicates first)
        duplicateGroups.sort((a, b) => b.count - a.count);

        console.log(`Found ${duplicateGroups.length} groups of duplicates`);
        return duplicateGroups;
    }

    /**
     * Calculate perceptual hash for an image
     * @param {string} imagePath - Path to the image file
     * @returns {string} Perceptual hash of the image
     */
    async calculateImageHash(imagePath) {
        try {
            // Use image-hash library for perceptual hashing
            const hashAsync = promisify(imageHash);
            return await hashAsync(imagePath, 16, 'hex');
        } catch (error) {
            // Fallback: try using Sharp for basic processing
            try {
                const buffer = await sharp(imagePath)
                    .resize(8, 8, { fit: 'fill' })
                    .greyscale()
                    .raw()
                    .toBuffer();
                
                // Create a simple hash from the pixel data
                const hash = require('crypto')
                    .createHash('md5')
                    .update(buffer)
                    .digest('hex');
                
                return hash;
            } catch (sharpError) {
                throw new Error(`Unable to process image: ${sharpError.message}`);
            }
        }
    }

    /**
     * Get image as base64 for preview
     * @param {string} imagePath - Path to the image file
     * @param {number} maxWidth - Maximum width for preview (default: 300)
     * @returns {string} Base64 encoded image data
     */
    async getImageAsBase64(imagePath, maxWidth = 300) {
        try {
            const buffer = await sharp(imagePath)
                .resize(maxWidth, null, {
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .jpeg({ quality: 80 })
                .toBuffer();
            
            return `data:image/jpeg;base64,${buffer.toString('base64')}`;
        } catch (error) {
            throw new Error(`Failed to generate preview: ${error.message}`);
        }
    }

    /**
     * Get image metadata
     * @param {string} imagePath - Path to the image file
     * @returns {Object} Image metadata
     */
    async getImageMetadata(imagePath) {
        try {
            const metadata = await sharp(imagePath).metadata();
            const stats = await fs.stat(imagePath);
            
            return {
                width: metadata.width,
                height: metadata.height,
                format: metadata.format,
                size: stats.size,
                density: metadata.density,
                hasProfile: !!metadata.icc,
                modified: stats.mtime
            };
        } catch (error) {
            throw new Error(`Failed to get metadata: ${error.message}`);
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
}

module.exports = ImageProcessor;
