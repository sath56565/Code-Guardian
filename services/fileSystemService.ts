

import type { ProjectFile } from '../types';

function getMimeTypeFromPath(path: string): string {
    const extension = path.split('.').pop()?.toLowerCase();
    switch (extension) {
        case 'png': return 'image/png';
        case 'jpg':
        case 'jpeg': return 'image/jpeg';
        case 'gif': return 'image/gif';
        case 'svg': return 'image/svg+xml';
        default: return 'application/octet-stream';
    }
}

async function processFileList(fileList: FileList): Promise<ProjectFile[]> {
    const supportedExtensions = ['.py', '.md', '.txt', '.json', '.yml', '.css', '.js', '.ts', '.tsx', '.html', '.svg', '.png', '.jpg', '.jpeg', '.gif'];
    const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.svg'];

    const supportedFiles = Array.from(fileList).filter(file => 
        supportedExtensions.some(ext => file.name.endsWith(ext))
    );
    
    const projectFiles: ProjectFile[] = await Promise.all(
        supportedFiles.map(async (file) => {
            const path = (file as any).webkitRelativePath || file.name;
            const isImage = imageExtensions.some(ext => file.name.endsWith(ext));

            if (isImage) {
                const dataUrl = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result as string);
                    reader.onerror = error => reject(error);
                    reader.readAsDataURL(file);
                });
                return { path, content: dataUrl };
            } else {
                const content = await file.text();
                return { path, content };
            }
        })
    );

    return projectFiles;
}

function downloadFile(filename: string, content: string | Blob) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}



export const fileSystemService = {
    processFileList,
    downloadFile,
};
