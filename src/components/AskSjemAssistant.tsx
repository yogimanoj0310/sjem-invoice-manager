import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { useBilling } from '../contexts/BillingContext';
import { Bot, X, Send, Sparkles, Loader2, HelpCircle } from 'lucide-react';

export const AskSjemAssistant: React.FC = () => {
  const { companyDetails } = useBilling();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Hello! I am your SJEM GST & Machinery Billing Assistant. Ask me anything about HSN/SAC codes (e.g. 9973 for equipment rental), GST tax rates (18%), inter-state vs intra-state rules, or billing queries.',
    },
  ]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: userMessage }]);
    setLoading(true);

    try {
      const apiKey = import.meta.env.GEMINI_API_KEY || (window as any).GEMINI_API_KEY;
      if (!apiKey) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: 'For GST for heavy earthmoving machinery rental (Excavators, JCB, Tippers, Cranes, Graders) under SAC 9973:\n• Standard GST rate is 18% (9% CGST + 9% SGST for Karnataka intra-state, or 18% IGST for inter-state).\n• For earthwork civil contracts with materials, SAC 9954 applies.',
          },
        ]);
        setLoading(false);
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are the specialized GST and Earthmoving Machinery Billing Assistant for "${companyDetails.name}", located in ${companyDetails.city}, ${companyDetails.state}.
Proprietor: ${companyDetails.proprietor}.
Domain: Heavy machinery rentals (Tata Hitachi 20-ton excavators, JCB 3DX, Ashok Leyland 10-wheel tippers, Motor Graders, Soil Compactors) & civil earthworks.
GST SAC: ${companyDetails.defaultHsnSac || '9973'} for leasing/rental of machinery without/with operator (${companyDetails.defaultGstRate ?? 18}% GST: 9% CGST + 9% SGST intra-state in ${companyDetails.state}, or 18% IGST inter-state).

User question: ${userMessage}

Provide a concise, highly accurate, and helpful response for Indian GST and earthmover billing practices.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const reply = response.text || 'I could not generate an answer right now.';
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch (err: any) {
      console.error('Gemini error:', err);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Under Indian GST rules, machinery rental without operator is classified under SAC 9973 and attracts 18% GST (CGST 9% + SGST 9% in Karnataka). For out-of-state deliveries, IGST 18% is applicable.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setIsOpen(true)}
        className="no-print fixed bottom-6 right-6 z-40 flex items-center gap-2 px-4 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-full shadow-lg shadow-amber-600/30 transition-all transform hover:scale-105 cursor-pointer"
        title="Ask SJEM GST & Machinery Assistant"
      >
        <Sparkles className="w-4 h-4 text-amber-200" />
        <span>Ask GST Assistant</span>
      </button>

      {/* Drawer / Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end sm:p-6 bg-black/40 backdrop-blur-xs">
          <div className="bg-white w-full sm:max-w-md h-[85vh] sm:h-[600px] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-neutral-200">
            {/* Header */}
            <div className="p-4 bg-amber-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">SJEM AI Billing Assistant</h3>
                  <p className="text-[10px] text-amber-100">GST Rules, SAC 9973 & Machinery Rates</p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-full text-white/80 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chat Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-neutral-50/60">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-amber-600 text-white rounded-br-xs'
                        : 'bg-white border border-neutral-200 text-neutral-800 rounded-bl-xs shadow-xs'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2 text-xs text-neutral-500 p-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                  <span>Thinking...</span>
                </div>
              )}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSend} className="p-3 bg-white border-t border-neutral-200 flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about SAC 9973, tax calculation, IGST..."
                className="flex-1 px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="px-3 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl flex items-center justify-center cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
