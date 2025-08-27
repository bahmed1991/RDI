# RDI - Remove Duplicate Images 🗂️

A web-based tool to efficiently find and remove duplicate images from your directories. RDI uses advanced perceptual hashing algorithms to detect identical images, even with different file names or slight variations.

## 🚀 Features

- **Multiple Directory Scanning**: Scan one or more directories simultaneously
- **Smart Duplicate Detection**: Uses perceptual hashing to find true image duplicates
- **Side-by-Side Comparison**: View duplicate images with detailed file information
- **Intelligent Suggestions**: Automatically suggests which duplicates to keep (largest files)
- **Bulk Operations**: Select all, select none, or select suggested duplicates
- **Safe Deletion**: Secure file deletion with confirmation dialogs
- **Real-time Previews**: View image thumbnails and full-size previews
- **Responsive Design**: Works on desktop and mobile devices
- **Progress Tracking**: Visual progress indicators for long operations

## 🛠️ Technology Stack

- **Backend**: Node.js with Express.js
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Image Processing**: Sharp, image-hash libraries
- **File Operations**: fs-extra for safe file management
- **UI/UX**: Modern, responsive design with animations

## 📋 Prerequisites

- Node.js (v16 or higher)
- npm (Node Package Manager)
- Windows, macOS, or Linux

## 🔧 Installation

1. **Clone or download the project** to your desired location
2. **Navigate to the project directory**:
   ```bash
   cd RDI
   ```
3. **Install dependencies**:
   ```bash
   npm install
   ```

## 🚀 Running the Application

### Option 1: Production Mode
```bash
npm start
```

### Option 2: Development Mode (with auto-restart)
```bash
npm run dev
```

The application will be available at: **http://localhost:3000**

## 📖 How to Use

### Step 1: Add Directories
1. Enter the full path to a directory containing images
2. Click "Add Directory" or press Enter
3. Repeat to add multiple directories
4. Remove directories using the "Remove" button if needed

### Step 2: Scan for Duplicates
1. Click "Scan for Duplicates" button
2. Wait for the analysis to complete (progress is shown)
3. The app will scan all specified directories recursively

### Step 3: Review Results
- **Statistics**: View total duplicates found and potential space savings
- **Groups**: Each group contains identical images
- **Suggestions**: The app suggests keeping the largest version of each duplicate
- **Preview**: Click on images or filenames to view full-size previews

### Step 4: Select Files for Deletion
- **Select All**: Choose all duplicate images
- **Select None**: Deselect all images
- **Select Suggested**: Choose recommended files (keeps largest versions)
- **Manual Selection**: Check/uncheck individual images

### Step 5: Delete Duplicates
1. Click "Delete Selected" button
2. Review the confirmation dialog showing files to be deleted
3. Click "Yes, Delete" to permanently remove files
4. View deletion results and statistics

## ⚙️ Supported Image Formats

- JPEG (.jpg, .jpeg)
- PNG (.png)
- GIF (.gif)
- BMP (.bmp)
- WebP (.webp)
- TIFF (.tiff)

## 🔒 Safety Features

- **Confirmation Dialogs**: All deletions require explicit confirmation
- **Path Validation**: Prevents deletion of files outside specified directories
- **Image Format Verification**: Only processes supported image formats
- **Error Handling**: Graceful handling of file system errors
- **Progress Tracking**: Real-time feedback during operations

## 📊 API Endpoints

The application provides several REST API endpoints:

- `POST /api/scan-directories` - Validate and scan directories
- `POST /api/find-duplicates` - Find duplicate images
- `POST /api/delete-files` - Delete selected files
- `GET /api/image-preview` - Get image preview (base64)

## 🎨 User Interface

- **Modern Design**: Clean, intuitive interface with smooth animations
- **Responsive Layout**: Works on all screen sizes
- **Visual Feedback**: Loading spinners, progress bars, and notifications
- **Dark/Light Themes**: Automatic theme adaptation
- **Accessibility**: Keyboard navigation and screen reader support

## 🚨 Important Notes

- **Backup First**: Always backup important files before running bulk deletions
- **Irreversible**: File deletions are permanent and cannot be undone
- **Large Directories**: Scanning very large directories may take considerable time
- **Memory Usage**: Processing many large images may require significant system memory

## 🔍 How Duplicate Detection Works

1. **Directory Scanning**: Recursively finds all image files
2. **Perceptual Hashing**: Generates unique hashes based on image content
3. **Hash Comparison**: Groups images with identical hashes
4. **Size Sorting**: Orders duplicates by file size (largest first)
5. **Smart Suggestions**: Recommends keeping the highest quality version

## 📈 Performance Tips

- **Smaller Batches**: Process directories with fewer files for faster results
- **SSD Storage**: Running on SSD drives improves scanning speed
- **Available RAM**: Ensure sufficient memory for processing large images
- **Close Other Apps**: Free up system resources during large scans

## 🛡️ Troubleshooting

### Common Issues:

**Permission Errors**:
- Ensure the application has read/write permissions to target directories
- Run with appropriate user privileges if needed

**Memory Issues**:
- Reduce the number of directories scanned simultaneously
- Close other memory-intensive applications

**Slow Performance**:
- Scan smaller directories first
- Check available disk space
- Ensure good system performance

**Image Loading Issues**:
- Verify image files are not corrupted
- Check supported formats list
- Ensure files are accessible

## 📄 License

MIT License - feel free to use, modify, and distribute.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues, feature requests, or pull requests.

### Development Setup
1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Make your changes
4. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
5. Push to the branch (`git push origin feature/AmazingFeature`)
6. Open a Pull Request

## 👨‍💻 Author

**B Ahmed** - [GitHub Profile](https://github.com/bahmed1991)

## 📞 Support

For support or questions, please create an issue in the project repository.

---

**⚠️ Disclaimer**: This tool permanently deletes files. Always backup important data before use. Use at your own risk.

⭐ If you find this project helpful, please consider giving it a star on GitHub!
