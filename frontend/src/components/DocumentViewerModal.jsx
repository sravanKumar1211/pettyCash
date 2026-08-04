import React from 'react';
import { FiDownload, FiExternalLink } from 'react-icons/fi';
import Drawer from './Drawer';

const DocumentViewerModal = ({ documentUrl, documentName = 'Attachment Document', onClose }) => {
  const isOpen = Boolean(documentUrl);

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title={documentName}>
      {documentUrl && (
        <div className="flex flex-col h-full space-y-4">
          {/* URL details */}
          <div className="text-xs text-slate-400 truncate bg-slate-50 dark:bg-slate-700/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
            <p className="font-semibold text-slate-500 uppercase tracking-wider mb-0.5">Attachment Path</p>
            <span className="font-mono text-[10px]">{documentUrl}</span>
          </div>

          {/* Document Viewer Body */}
          <div className="flex-1 bg-slate-100 dark:bg-slate-900/40 min-h-[320px] rounded-2xl flex items-center justify-center overflow-auto border border-slate-200 dark:border-slate-700">
            {documentUrl.toLowerCase().endsWith('.pdf') || documentUrl.includes('.pdf?') ? (
              <iframe
                src={documentUrl}
                title={documentName}
                className="w-full h-full min-h-[320px] rounded-2xl bg-white shadow-sm border-0"
              ></iframe>
            ) : (
              <div className="max-w-full max-h-full flex items-center justify-center p-2">
                <img
                  src={documentUrl}
                  alt={documentName}
                  className="max-w-full max-h-[50vh] object-contain rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 bg-white"
                />
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <a
              href={documentUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-bold rounded-xl text-xs transition"
            >
              <FiExternalLink />
              <span>Open Original</span>
            </a>
            <a
              href={documentUrl}
              download
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 bg-primary text-white hover:bg-primary-dark font-bold rounded-xl text-xs shadow-md transition"
            >
              <FiDownload />
              <span>Download</span>
            </a>
          </div>
        </div>
      )}
    </Drawer>
  );
};

export default DocumentViewerModal;
