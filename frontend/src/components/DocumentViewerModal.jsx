import React from 'react';
import { FiX, FiDownload, FiExternalLink, FiFileText } from 'react-icons/fi';

const DocumentViewerModal = ({ documentUrl, documentName = 'Attachment Document', onClose }) => {
  if (!documentUrl) return null;

  const isPdf = documentUrl.toLowerCase().endsWith('.pdf') || documentUrl.includes('.pdf?');

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-4xl h-[85vh] rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden relative">
        {/* Modal Header */}
        <div className="p-4 px-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary-10 text-primary rounded-xl">
              <FiFileText className="text-xl" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm truncate max-w-md">{documentName}</h3>
              <p className="text-[11px] text-slate-400 truncate max-w-md">{documentUrl}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={documentUrl}
              target="_blank"
              rel="noreferrer"
              className="p-2 text-slate-600 hover:text-primary hover:bg-slate-200/50 rounded-xl transition flex items-center gap-1 text-xs font-semibold"
            >
              <FiExternalLink className="text-base" />
              <span>Open Original</span>
            </a>
            <a
              href={documentUrl}
              download
              className="p-2 bg-primary text-white hover:bg-primary-dark rounded-xl transition flex items-center gap-1 text-xs font-semibold"
            >
              <FiDownload className="text-base" />
              <span>Download</span>
            </a>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 rounded-xl transition"
            >
              <FiX className="text-2xl" />
            </button>
          </div>
        </div>

        {/* Content Viewer Body */}
        <div className="flex-1 bg-slate-100 p-4 flex items-center justify-center overflow-auto">
          {isPdf ? (
            <iframe
              src={documentUrl}
              title={documentName}
              className="w-full h-full rounded-2xl border border-slate-200 bg-white shadow-sm"
            ></iframe>
          ) : (
            <div className="max-w-full max-h-full flex items-center justify-center p-2">
              <img
                src={documentUrl}
                alt={documentName}
                className="max-w-full max-h-[70vh] object-contain rounded-2xl shadow-lg border border-slate-200 bg-white"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentViewerModal;
