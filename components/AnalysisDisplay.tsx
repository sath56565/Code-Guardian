

import React, { useEffect, useRef, useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import type { ProjectAnalysisResult, NodeDetail, ProjectFile } from '../types';
import { MagnifyingGlassPlusIcon, MagnifyingGlassMinusIcon, ArrowPathIcon, ExclamationTriangleIcon, SparklesIcon, DocumentArrowDownIcon, LoadingSpinner } from './Icons';

interface AnalysisDisplayProps {
    result: ProjectAnalysisResult;
    projectFiles: ProjectFile[];
    onAddFile: (file: ProjectFile) => void;
}

const ZoomButton: React.FC<{ onClick: () => void; title: string; children: React.ReactNode }> = ({ onClick, title, children }) => (
    <button
        onClick={onClick}
        title={title}
        className="p-1.5 rounded-md text-gray-600 hover:bg-gray-200 hover:text-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-blue-500 transition-colors"
    >
        {children}
    </button>
);

const DetailItem: React.FC<{ label: string; children: React.ReactNode; fullWidth?: boolean }> = ({ label, children, fullWidth }) => (
    <div className={fullWidth ? 'col-span-2' : ''}>
        <p className="font-semibold text-gray-600 text-xs uppercase tracking-wider">{label}</p>
        <div className="text-gray-800 text-sm mt-0.5">{children}</div>
    </div>
);

const ConnectionTags: React.FC<{ title: string; items: string[] }> = ({ title, items }) => {
    if (!items || items.length === 0) return null;
    return (
        <DetailItem label={title} fullWidth>
            <div className="flex flex-wrap gap-1 mt-1">
                {items.map(item => (
                    <span key={item} className="bg-blue-100 text-blue-800 text-xs font-mono px-2 py-0.5 rounded-full border border-blue-200">
                        {item}
                    </span>
                ))}
            </div>
        </DetailItem>
    );
};

const NodeDetailModal: React.FC<{ node: NodeDetail | null, onClose: () => void }> = ({ node, onClose }) => {
    if (!node) return null;

    return (
        <div 
            className="fixed inset-0 bg-black/40 z-40 flex justify-center items-center backdrop-blur-sm"
            onClick={onClose}
        >
            <div 
                className="relative z-50 p-6 bg-white border border-gray-300 rounded-lg shadow-xl text-gray-900 max-w-2xl w-full transition-all m-4"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-xl text-blue-700 font-mono break-all">{node.id}</h3>
                    <span className="bg-blue-600 text-white text-sm font-semibold px-3 py-1 rounded-full ml-3 whitespace-nowrap">{node.nodeType}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                    <DetailItem label="Functionality" fullWidth>
                        {node.functionality}
                    </DetailItem>
                    <DetailItem label="Location" fullWidth>
                        <span className="font-mono">{node.location}</span>
                    </DetailItem>

                    <DetailItem label="Inputs">
                        {node.inputs || 'None'}
                    </DetailItem>
                    <DetailItem label="Outputs">
                        {node.outputs || 'None'}
                    </DetailItem>
                    
                    <ConnectionTags title="Dependencies" items={node.dependencies} />
                    <ConnectionTags title="Used By" items={node.usedBy} />
                </div>

                {node.codeSnippet && (
                    <div className="mt-5">
                         <p className="font-semibold text-gray-600 text-xs uppercase tracking-wider mb-2">Code Snippet</p>
                        <div className="rounded-md overflow-hidden text-sm max-h-48 overflow-y-auto code-block-light border border-gray-300">
                            <SyntaxHighlighter
                                language="python"
                                style={vscDarkPlus}
                                customStyle={{ margin: 0, backgroundColor: '#f8fafc' }}
                                codeTagProps={{ style: { fontFamily: '"Fira Code", "Dank Mono", monospace', fontSize: '0.8rem' } }}
                            >
                                {node.codeSnippet}
                            </SyntaxHighlighter>
                        </div>
                    </div>
                )}
                 <button 
                    onClick={onClose}
                    className="absolute top-2 right-2 text-gray-500 hover:text-gray-700"
                    title="Close"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                 </button>
            </div>
        </div>
    );
};


const Diagram: React.FC<{ diagramCode: string | null; nodeDetails: NodeDetail[] | undefined; title: string }> = ({ diagramCode, nodeDetails, title }) => {
    const mermaidRef = useRef<HTMLDivElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [zoom, setZoom] = useState(1);
    const [selectedNode, setSelectedNode] = useState<NodeDetail | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const [isPanning, setIsPanning] = useState(false);
    const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
    const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({ x: 0, y: 0, panX: 0, panY: 0 });
    const [diagramDimensions, setDiagramDimensions] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

    useEffect(() => {
        const renderMermaid = async () => {
            if (diagramCode && mermaidRef.current) {
                setError(null);
                try {
                    const uniqueId = `mermaid-graph-${Math.random().toString(36).substring(2, 9)}`;
                    // @ts-ignore
                    const { svg } = await window.mermaid.render(uniqueId, diagramCode);
                    if (mermaidRef.current) {
                       mermaidRef.current.innerHTML = svg;

                        // Get the actual SVG dimensions after rendering
                        const svgElement = mermaidRef.current.querySelector('svg');
                        if (svgElement) {
                            const rect = svgElement.getBoundingClientRect();
                            setDiagramDimensions({
                                width: rect.width,
                                height: rect.height
                            });
                        }

                        if (nodeDetails) {
                            const nodeMap = new Map(nodeDetails.filter(n => n && n.id).map(n => [n.id, n]));
                            mermaidRef.current.querySelectorAll('.node').forEach(nodeEl => {
                                const nodeId = nodeEl.id.replace(`${uniqueId}-`, '').split('-')[0];
                                const detail = nodeMap.get(nodeId);
                                
                                const nodeElement = nodeEl as HTMLElement;
                                nodeElement.style.cursor = 'pointer';

                                if (detail) {
                                    nodeEl.addEventListener('click', () => {
                                        setSelectedNode(detail);
                                    });
                                }
                            });
                        }
                    }
                } catch (e) {
                    console.error('Mermaid rendering error:', e);
                    const errorMessage = e instanceof Error ? e.message : 'Unknown error';
                    setError(errorMessage.split('Caused by:')[0]);
                    if (mermaidRef.current) {
                        mermaidRef.current.innerHTML = '';
                    }
                }
            } else {
                 setError(null);
                 if(mermaidRef.current) mermaidRef.current.innerHTML = '';
                 setDiagramDimensions({ width: 0, height: 0 });
            }
        };
        // @ts-ignore
        if (window.mermaid) {
            renderMermaid();
        }
    }, [diagramCode, nodeDetails]);

    // Effect to reset pan offset when diagram dimensions change
    useEffect(() => {
        if (diagramDimensions.width > 0 && diagramDimensions.height > 0) {
            // Reset pan offset when new diagram is loaded
            setPanOffset({ x: 0, y: 0 });
        }
    }, [diagramDimensions]);

    // Cleanup effect for panning event listeners
    useEffect(() => {
        return () => {
            // Clean up event listeners when component unmounts
            document.removeEventListener('mousemove', handleDocumentMouseMove);
            document.removeEventListener('mouseup', handleDocumentMouseUp);
        };
    }, []);

    if (!diagramCode) {
        return null;
    }

    const handleZoomIn = () => {
        const maxZoom = isFullscreen ? 10 : 5;
        setZoom(prev => Math.min(prev * 1.25, maxZoom));
    };
    
    const handleZoomOut = () => {
        const minZoom = isFullscreen ? 0.1 : 0.2;
        setZoom(prev => Math.max(prev / 1.25, minZoom));
    };
    
    const handleResetZoom = () => {
        setZoom(1);
        setPanOffset({ x: 0, y: 0 });
    };
    
    // Function to fit diagram to viewport
    const handleFitToView = () => {
        if (scrollRef.current && diagramDimensions.width > 0 && diagramDimensions.height > 0) {
            const container = scrollRef.current;
            const containerRect = container.getBoundingClientRect();
            
            // Calculate zoom to fit the diagram within the container
            const scaleX = (containerRect.width - 40) / diagramDimensions.width; // 40px padding
            const scaleY = (containerRect.height - 40) / diagramDimensions.height;
            const newZoom = Math.min(scaleX, scaleY, 1); // Don't zoom in beyond 100%
            
            setZoom(newZoom);
            setPanOffset({ x: 0, y: 0 }); // Center the diagram
        }
    };
    

    
    const handleWheel: React.WheelEventHandler<HTMLDivElement> = (e) => {
        e.preventDefault();
        const delta = e.deltaY;
        
        // Enhanced zoom with better scaling for fullscreen
        setZoom(prev => {
            const factor = delta < 0 ? 1.1 : 1 / 1.1;
            const next = prev * factor;
            const minZoom = isFullscreen ? 0.1 : 0.2; // Allow more zoom out in fullscreen
            const maxZoom = isFullscreen ? 10 : 5;    // Allow more zoom in in fullscreen
            return Math.min(Math.max(next, minZoom), maxZoom);
        });
    };

    // Enhanced panning handlers using CSS transforms
    const handleMouseDown = (e: React.MouseEvent) => {
        if (e.button !== 0) return; // Only left mouse button
        
        e.preventDefault();
        e.stopPropagation();
        
        console.log('Mouse down - starting panning'); // Debug log
        
        setIsPanning(true);
        panStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            panX: panOffset.x,
            panY: panOffset.y,
        };
        
        // Add event listeners to document for better panning
        document.addEventListener('mousemove', handleDocumentMouseMove);
        document.addEventListener('mouseup', handleDocumentMouseUp);
        
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isPanning) return;
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDocumentMouseMove = (e: MouseEvent) => {
        if (!isPanning) return;
        
        e.preventDefault();
        const dx = e.clientX - panStartRef.current.x;
        const dy = e.clientY - panStartRef.current.y;
        
        const newPanX = panStartRef.current.panX + dx;
        const newPanY = panStartRef.current.panY + dy;
        
        console.log('Panning:', { dx, dy, newPanX, newPanY }); // Debug log
        
        setPanOffset({
            x: newPanX,
            y: newPanY
        });
    };

    const handleDocumentMouseUp = () => {
        console.log('Mouse up - stopping panning'); // Debug log
        setIsPanning(false);
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
        
        // Remove document event listeners
        document.removeEventListener('mousemove', handleDocumentMouseMove);
        document.removeEventListener('mouseup', handleDocumentMouseUp);
    };

    const handleMouseUp = () => {
        handleDocumentMouseUp();
    };

    const handleMouseLeave = () => {
        // Don't stop panning when leaving the container - let document events handle it
        if (!isPanning) return;
    };

    // Calculate container dimensions based on zoom and diagram size
    const containerWidth = Math.max(diagramDimensions.width * zoom, 400);
    const containerHeight = Math.max(diagramDimensions.height * zoom, 300);

    return (
        <div
            className={isFullscreen ? 'fixed inset-0 z-50 bg-black/80' : 'mt-6'}
            onClick={isFullscreen ? () => setIsFullscreen(false) : undefined}
        >
            <NodeDetailModal node={selectedNode} onClose={() => setSelectedNode(null)} />
            {!isFullscreen && (
                <h3 className="text-lg font-semibold mt-6 mb-3 border-b border-gray-300 pb-1 text-gray-900">{title}</h3>
            )}
            <div
                className={isFullscreen ? 'bg-white w-full h-full' : 'bg-white rounded-lg border border-gray-300 shadow-md'}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-2 border-b border-gray-200 flex items-center justify-end space-x-2">
                    <p className="text-sm text-gray-600 mr-auto px-2 select-none">
                        {isPanning ? '🖐️ Panning - Drag to move diagram' : 
                         isFullscreen ? 'Fullscreen: Drag to pan, scroll to zoom, click nodes for details' :
                         'Click any node for details'}
                    </p>
                    <span className="text-sm text-gray-600 mr-2">Pan: ({Math.round(panOffset.x)}, {Math.round(panOffset.y)})</span>
                    <span className="text-sm text-gray-600 mr-2">Zoom: {Math.round(zoom * 100)}%</span>
                    <ZoomButton onClick={handleZoomOut} title="Zoom Out"><MagnifyingGlassMinusIcon /></ZoomButton>
                    <ZoomButton onClick={handleZoomIn} title="Zoom In"><MagnifyingGlassPlusIcon /></ZoomButton>
                    <ZoomButton onClick={handleResetZoom} title="Reset Zoom"><ArrowPathIcon /></ZoomButton>
                    <ZoomButton onClick={handleFitToView} title="Fit to View">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                            <path d="M3 9V5a2 2 0 0 1 2-2h4v2H5v4H3zm0 6h2v4h4v2H5a2 2 0 0 1-2-2v-4zm14-12h4a2 2 0 0 1 2 2v4h-2V5h-4V3zm6 12v4a2 2 0 0 1-2 2h-4v-2h4v-4h2z" />
                        </svg>
                    </ZoomButton>
                    <ZoomButton onClick={() => setIsFullscreen(true)} title="Fullscreen (double-click diagram too)">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                            <path d="M3 9V5a2 2 0 0 1 2-2h4v2H5v4H3zm0 6h2v4h4v2H5a2 2 0 0 1-2-2v-4zm14-12h4a2 2 0 0 1 2 2v4h-2V5h-4V3zm6 12v4a2 2 0 0 1-2 2h-4v-2h4v-4h2z" />
                        </svg>
                    </ZoomButton>
                    {isFullscreen && (
                        <ZoomButton onClick={() => setIsFullscreen(false)} title="Exit Fullscreen">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                                <path d="M9 3H5a2 2 0 0 0-2 2v4h2V5h4V3zm6 0v2h4v4h2V5a2 2 0 0 0-2-2h-4zM3 15v4a2 2 0 0 0 2 2h4v-2H5v-4H3zm18 0h-2v4h-4v2h4a2 2 0 0 0 2-2v-4z" />
                            </svg>
                        </ZoomButton>
                    )}
                </div>
                
                <div
                    ref={scrollRef}
                    className={`${isFullscreen ? 'overflow-hidden p-0 bg-gray-50 h-full w-full' : 'overflow-hidden p-4 bg-gray-50'} diagram-container`}
                    data-panning={isPanning}
                    style={{ 
                        minHeight: isFullscreen ? '100vh' : '200px', 
                        width: '100%',
                        height: isFullscreen ? '100vh' : 'auto',
                        position: 'relative',
                        cursor: isPanning ? 'grabbing' : 'grab',
                        border: isPanning ? '2px solid #3b82f6' : '2px solid transparent'
                    }}
                    onWheel={handleWheel}
                    onDoubleClick={() => setIsFullscreen(true)}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseLeave}
                    title={isPanning ? "Release mouse button to stop panning" : "Double-click to fullscreen; hold and drag to pan; scroll to zoom in fullscreen"}
                >
                    {error ? (
                        <div className="text-red-600 flex flex-col items-center justify-center p-4">
                           <ExclamationTriangleIcon className="w-10 h-10 mb-2"/>
                           <p className="font-semibold text-center">Mermaid Diagram Error</p>
                           <pre className="mt-2 text-xs whitespace-pre-wrap bg-red-50 text-red-800 p-2 rounded w-full text-center border border-red-200">{error}</pre>
                        </div>
                    ) : (
                        <div 
                            ref={mermaidRef} 
                            className="mermaid"
                            style={{
                                transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
                                transformOrigin: isFullscreen ? 'center center' : '0 0',
                                transition: isPanning ? 'none' : 'transform 0.15s ease-out',
                                width: diagramDimensions.width || '100%',
                                height: diagramDimensions.height || '200px',
                                minWidth: isFullscreen ? 'auto' : '100%',
                                minHeight: isFullscreen ? 'auto' : '200px',
                                overflow: 'visible',
                                cursor: isPanning ? 'grabbing' : 'grab',
                                position: isFullscreen ? 'absolute' : 'relative',
                                zIndex: 1,
                                left: isFullscreen ? '50%' : 'auto',
                                top: isFullscreen ? '50%' : 'auto',
                                marginLeft: isFullscreen ? '-50%' : 'auto',
                                marginTop: isFullscreen ? '-50%' : 'auto'
                            }}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

const resolveImagePath = (src: string, basePath: string): string => {
    if (!src || src.startsWith('/') || src.startsWith('http') || src.startsWith('data:')) {
        return src;
    }
    const pathParts = basePath.split('/');
    pathParts.pop(); // remove filename to get dir
    
    const srcParts = src.split('/');
    for (const part of srcParts) {
        if (part === '..') {
            if (pathParts.length > 0) pathParts.pop();
        } else if (part !== '.') {
            pathParts.push(part);
        }
    }
    return pathParts.join('/');
};

const MarkdownRenderer: React.FC<{ markdown: string, projectFiles: ProjectFile[], basePath: string }> = ({ markdown, projectFiles, basePath }) => {
    
    const imageMap = useMemo(() => {
        const map = new Map<string, string>();
        projectFiles
            .filter(f => f.content.startsWith('data:image'))
            .forEach(f => {
                map.set(f.path, f.content);
            });
        return map;
    }, [projectFiles]);

    const markdownComponents = {
        h1: ({node, ...props}) => <div className="flex justify-between items-center"><h1 className="text-3xl font-bold mb-4 border-b border-gray-300 pb-2 flex items-center text-gray-900"><SparklesIcon className="!w-6 !h-6 mr-2 text-blue-600"/>Project Analysis</h1></div>,
        h2: ({node, ...props}) => <h2 className="text-2xl font-semibold mt-6 mb-3 border-b border-gray-300 pb-1 text-gray-900" {...props} />,
        h3: ({node, ...props}) => <h3 className="text-xl font-semibold mt-4 mb-2 text-gray-900" {...props} />,
        pre: ({node, children, ...props}) => {
             const child = React.Children.toArray(children)[0];

             if (React.isValidElement(child) && child.type === 'code') {
                 // This handles fenced code blocks from markdown
                 const codeProps = child.props as { className?: string; children?: React.ReactNode };
                 const language = codeProps.className?.replace('language-', '') || '';
                 if (language === 'mermaid') {
                     // This mermaid block is inside a file analysis, which should be handled by the Diagram component.
                     // We can choose to render nothing here as it is redundant.
                     return null;
                 }
                 return (
                     <div className="my-2 rounded-md overflow-hidden text-sm code-block-light border border-gray-300">
                         <SyntaxHighlighter language={language} style={vscDarkPlus} customStyle={{ margin: 0, backgroundColor: '#f8fafc' }}>
                             {String(codeProps.children).replace(/\n$/, '')}
                         </SyntaxHighlighter>
                     </div>
                 );
             }
             return <pre className="bg-gray-100 p-4 rounded-md my-2 border border-gray-300" {...props}>{children}</pre>;
        },
        code: ({node, className, children, ...props}) => {
            const match = /language-(\w+)/.exec(className || '');
            return !match ? (
                <code className="bg-blue-100 text-blue-800 rounded px-1 py-0.5 border border-blue-200" {...props}>
                    {children}
                </code>
            ) : null;
        },
        img: ({node, ...props}) => {
            if (!props.src) return null;
            const resolvedSrc = resolveImagePath(props.src, basePath);
            const dataUrl = imageMap.get(resolvedSrc);
            
            if (dataUrl) {
                return <img src={dataUrl} alt={props.alt || ''} className="max-w-full my-2 rounded-md border border-gray-300 shadow-sm" />;
            }
            // Fallback for external images
            return <img {...props} className="max-w-full my-2 rounded-md border border-gray-300 shadow-sm" />;
        }
    };
    
    return (
        <div className="prose prose-sm md:prose-base max-w-none text-gray-900">
            <ReactMarkdown components={markdownComponents}>
                {markdown}
            </ReactMarkdown>
        </div>
    );
};


const AnalysisDisplay: React.FC<AnalysisDisplayProps> = ({ result, projectFiles, onAddFile }) => {
    const analysisContentRef = useRef<HTMLDivElement>(null);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

    const handleDownloadPdf = async () => {
        if (!analysisContentRef.current) return;
        setIsGeneratingPdf(true);
        try {
            const { jsPDF } = await import('jspdf');
            const html2canvas = (await import('html2canvas')).default;

            const element = analysisContentRef.current;
            const canvas = await html2canvas(element, {
                scale: 2,
                backgroundColor: '#111827',
                useCORS: true,
            });
            
            const imgData = canvas.toDataURL('image/png');
            
            const pdfWidth = 210;
            const pdfHeight = 297;
            const canvasWidth = canvas.width;
            const canvasHeight = canvas.height;
            const ratio = canvasHeight / canvasWidth;
            const imgWidth = pdfWidth;
            const imgHeight = imgWidth * ratio;
        
            const doc = new jsPDF('p', 'mm', 'a4');
            let heightLeft = imgHeight;
            let position = 0;
        
            doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pdfHeight;
        
            while (heightLeft > 0) {
                position -= pdfHeight;
                doc.addPage();
                doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
                heightLeft -= pdfHeight;
            }

            const pdfDataUrl = doc.output('datauristring');
            onAddFile({
                path: 'project-analysis.pdf',
                content: pdfDataUrl,
            });
        
            doc.save('project-analysis.pdf');
        } catch (error) {
            console.error("Failed to generate PDF:", error);
            alert("Could not generate the PDF. Please see the console for details.");
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-4">
                 <h1 className="text-3xl font-bold flex items-center"><SparklesIcon className="!w-6 !h-6 mr-2 text-blue-600"/>Project Analysis</h1>
                 <button 
                    onClick={handleDownloadPdf}
                    disabled={isGeneratingPdf}
                    className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white font-semibold rounded-md shadow-sm hover:bg-blue-500 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-blue-500"
                >
                    {isGeneratingPdf ? <LoadingSpinner/> : <DocumentArrowDownIcon/>}
                    <span className="ml-2">{isGeneratingPdf ? 'Generating...' : 'Download as PDF'}</span>
                </button>
            </div>
            
            <div ref={analysisContentRef}>
                <MarkdownRenderer 
                    markdown={result.summaryExplanation} 
                    projectFiles={projectFiles} 
                    basePath="" 
                />

                <Diagram diagramCode={result.summaryDiagram} nodeDetails={result.summaryNodeDetails} title="Project Overview Diagram" />

                <h2 className="text-2xl font-semibold mt-8 mb-4 border-b border-gray-300 pb-2">File-by-File Analysis</h2>

                {result.fileAnalyses.length > 0 ? (
                    result.fileAnalyses.map(fileAnalysis => (
                        <details key={fileAnalysis.path} className="bg-white border border-gray-200 p-4 rounded-lg my-4 shadow-sm" open>
                            <summary className="text-xl font-semibold cursor-pointer text-gray-900 hover:text-gray-700">
                                {fileAnalysis.path}
                            </summary>
                            <div className="mt-4 pl-4 border-l-2 border-gray-700">
                                 <MarkdownRenderer 
                                    markdown={fileAnalysis.explanation}
                                    projectFiles={projectFiles}
                                    basePath={fileAnalysis.path}
                                />
                                <Diagram diagramCode={fileAnalysis.diagram} nodeDetails={fileAnalysis.nodeDetails} title={`Logic Flow: ${fileAnalysis.path.split('/').pop()}`} />
                            </div>
                        </details>
                    ))
                ) : (
                    <p>No individual files were analyzed.</p>
                )}
            </div>
        </div>
    );
};

export default AnalysisDisplay;
