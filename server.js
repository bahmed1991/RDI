const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs-extra');
const ImageProcessor = require('./utils/imageProcessor');
const FileManager = require('./utils/fileManager');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialize utilities
const imageProcessor = new ImageProcessor();
const fileManager = new FileManager();

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API endpoint to scan directories for images
app.post('/api/scan-directories', async (req, res) => {
    try {
        const { directories } = req.body;
        
        if (!directories || !Array.isArray(directories) || directories.length === 0) {
            return res.status(400).json({ 
                error: 'Please provide at least one directory path' 
            });
        }

        // Validate directories exist
        for (const dir of directories) {
            if (!await fs.pathExists(dir)) {
                return res.status(400).json({ 
                    error: `Directory does not exist: ${dir}` 
                });
            }
        }

        const imageFiles = await imageProcessor.scanDirectories(directories);
        res.json({ 
            success: true, 
            imageCount: imageFiles.length,
            directories: directories 
        });

    } catch (error) {
        console.error('Error scanning directories:', error);
        res.status(500).json({ 
            error: 'Failed to scan directories',
            details: error.message 
        });
    }
});

// API endpoint to find duplicate images
app.post('/api/find-duplicates', async (req, res) => {
    try {
        const { directories } = req.body;
        
        if (!directories || !Array.isArray(directories)) {
            return res.status(400).json({ 
                error: 'Invalid directories provided' 
            });
        }

        const duplicateGroups = await imageProcessor.findDuplicates(directories);
        
        res.json({ 
            success: true, 
            duplicateGroups: duplicateGroups,
            totalDuplicates: duplicateGroups.reduce((sum, group) => sum + group.files.length, 0)
        });

    } catch (error) {
        console.error('Error finding duplicates:', error);
        res.status(500).json({ 
            error: 'Failed to find duplicates',
            details: error.message 
        });
    }
});

// API endpoint to delete selected files
app.post('/api/delete-files', async (req, res) => {
    try {
        const { filePaths } = req.body;
        
        if (!filePaths || !Array.isArray(filePaths) || filePaths.length === 0) {
            return res.status(400).json({ 
                error: 'No files specified for deletion' 
            });
        }

        const results = await fileManager.deleteFiles(filePaths);
        
        res.json({ 
            success: true, 
            results: results,
            deletedCount: results.filter(r => r.success).length,
            failedCount: results.filter(r => !r.success).length
        });

    } catch (error) {
        console.error('Error deleting files:', error);
        res.status(500).json({ 
            error: 'Failed to delete files',
            details: error.message 
        });
    }
});

// API endpoint to get image as base64 for preview
app.get('/api/image-preview', async (req, res) => {
    try {
        const { filepath } = req.query;
        
        if (!filepath || !await fs.pathExists(filepath)) {
            return res.status(404).json({ 
                error: 'Image file not found' 
            });
        }

        const imageBase64 = await imageProcessor.getImageAsBase64(filepath);
        res.json({ 
            success: true, 
            imageData: imageBase64,
            filename: path.basename(filepath)
        });

    } catch (error) {
        console.error('Error getting image preview:', error);
        res.status(500).json({ 
            error: 'Failed to load image preview',
            details: error.message 
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`RDI Server running on http://localhost:${PORT}`);
    console.log(`Access the application at: http://localhost:${PORT}`);
});

module.exports = app;
