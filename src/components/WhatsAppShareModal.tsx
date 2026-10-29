import React, { useState, useEffect } from 'react';
import { Invoice, InvoicePaymentSummary } from '../types';
import { useToast } from '../contexts/ToastContext';
import { 
  buildWhatsAppShareUrl, 
  generateWhatsAppInvoiceShareMessage, 
  generateWhatsAppPaymentReminderMessage,
  sanitizePhoneNumberForWhatsApp 
} from '../utils/paymentTracking';
import { 
  X, 
  Share2, 
  Copy, 
  Check, 
  AlertCircle, 
  ExternalLink, 
  MessageSquare, 
  FileText,
  Download
} from 'lucide-react';

interface WhatsAppShareModalProps {
  isOpen: boolean;
  mode: 'share_invoice' | 'payment_reminder';
  invoice: Invoice;
  summary: InvoicePaymentSummary;
  companyName: string;
  onClose: () => void;
  onTriggerPdfDownload?: () => void;
}

export const WhatsAppShareModal: React.FC<WhatsAppShareModalProps> = ({
  isOpen,
  mode,
  invoice,
  summary,
  companyName,
  onClose,
  onTriggerPdfDownload,
}) => {
  const { showToast } = useToast();

  const rawPhone = invoice.customer?.phone || '';
  const [phoneNumber, setPhoneNumber] = useState<string>(rawPhone);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setPhoneNumber(invoice.customer?.phone || '');
      setCopied(false);
    }
  }, [isOpen, invoice.customer?.phone]);

  if (!isOpen) return null;

  // Generate message based on mode
  let message = '';
  let title = '';
  let subtitle = '';

  try {
    if (mode === 'share_invoice') {
      title = 'Share Invoice via WhatsApp';
      subtitle = `Send tax invoice details to ${invoice.customer?.companyName || invoice.customer?.name}`;
      message = generateWhatsAppInvoiceShareMessage({
        invoice,
        summary,
        companyName,
      });
    } else {
      title = 'Send Payment Reminder';
      subtitle = `Polite reminder for outstanding balance on invoice ${invoice.invoiceNumber}`;
      message = generateWhatsAppPaymentReminderMessage({
        invoice,
        summary,
        companyName,
      });
    }
  } catch (err: any) {
    message = err?.message || 'Unable to generate message.';
  }

  const sanitizedPhone = sanitizePhoneNumberForWhatsApp(phoneNumber);
  const shareUrl = buildWhatsAppShareUrl(phoneNumber, message);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      showToast('Message copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      showToast('Could not copy to clipboard. Please copy manually.', 'error');
    }
  };

  const handleOpenWhatsApp = () => {
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber} - ${companyName}`,
          text: message,
        });
        showToast('Shared successfully', 'success');
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          showToast('Native share failed — use WhatsApp link or copy text', 'error');
        }
      }
    } else {
      showToast('Direct file sharing not supported on this browser. Please download the PDF and attach it manually.', 'info');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-neutral-200 overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-900">{title}</h3>
              <p className="text-xs text-neutral-500">{subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Customer Phone Number Section */}
          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1">
              Recipient WhatsApp Phone Number
            </label>
            <input
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="e.g. 9876543210 or 919876543210"
              className="w-full px-3 py-2 text-xs font-mono border border-neutral-300 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
            />
            {sanitizedPhone ? (
              <p className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1 font-mono">
                ✓ Formatted destination: +{sanitizedPhone}
              </p>
            ) : (
              <p className="text-[11px] text-amber-700 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                No phone number specified — clicking &quot;Open WhatsApp&quot; will let you select a contact in WhatsApp, or you can copy the message below.
              </p>
            )}
          </div>

          {/* Message Preview */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-neutral-700">Message Preview</span>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Text'}</span>
              </button>
            </div>
            <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-neutral-800 whitespace-pre-line max-h-48 overflow-y-auto leading-relaxed select-all">
              {message}
            </div>
          </div>

          {/* Helpful Attachment / Native Sharing Note for PDF mode */}
          {mode === 'share_invoice' && (
            <div className="p-3 bg-blue-50/70 border border-blue-200/70 rounded-xl text-xs text-blue-900 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold">
                <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Attaching PDF to WhatsApp:</span>
              </div>
              <p className="text-[11px] text-blue-800 leading-normal">
                WhatsApp Web/Desktop links prefill text messages. To include the official A4 invoice PDF:
              </p>
              <div className="flex items-center gap-2 pt-1">
                {onTriggerPdfDownload && (
                  <button
                    type="button"
                    onClick={onTriggerPdfDownload}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download Invoice PDF</span>
                  </button>
                )}
                {typeof navigator !== 'undefined' && 'share' in navigator && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-blue-300 text-blue-800 text-[11px] font-semibold rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>Native Share...</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Manual Reminder Disclaimer */}
          {mode === 'payment_reminder' && (
            <div className="p-3 bg-amber-50/70 border border-amber-200/70 rounded-xl text-xs text-amber-900">
              <p className="text-[11px] leading-normal">
                <strong>Manual Sending:</strong> Clicking &quot;Open in WhatsApp&quot; opens WhatsApp with your prefilled message so you can review the recipient and hit Send manually. No messages are sent in the background.
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 border-t border-neutral-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleCopyMessage}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              <span>Copy Message</span>
            </button>
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open in WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
