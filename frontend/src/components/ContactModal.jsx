import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Send, X } from 'lucide-react';
import { sendContactEmail } from '../api/contact';

const ISSUE_TOPICS = ['Bug / Issue', 'Feature Idea', 'API / Setup', 'General'];

export function ContactModal({ isOpen, onClose }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('idle'); // idle | submitting | success | error
  const [errorMsg, setErrorMsg] = useState('');

  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (status === 'success') setStatus('idle');
    const timer = setTimeout(() => nameInputRef.current?.focus(), 20);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
    setErrorMsg('');
    setStatus('idle');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setStatus('error');
      setErrorMsg('Please fill out all fields before sending.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus('error');
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setStatus('submitting');
    setErrorMsg('');
    try {
      await sendContactEmail({ name, email, subject, message });
      setStatus('success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setErrorMsg(
        err?.text || err?.message || 'Failed to send message via EmailJS. Please try again.'
      );
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-canvas)',
    borderWidth: 'var(--border-width)',
    borderStyle: 'solid',
    borderColor: 'var(--border-strong)',
    color: 'var(--text-primary)',
    borderRadius: 'var(--radius-control)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderWidth: 'var(--border-width)',
          borderStyle: 'solid',
          borderColor: 'var(--border-strong)',
          borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--shadow-card)',
          color: 'var(--text-primary)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
                borderRadius: 'var(--radius-control)',
              }}
              aria-hidden="true"
            >
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h2 id="contact-modal-title" className="text-base font-semibold">
                Contact Us
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Report a bug, share feedback, or send a direct message via email.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact dialog"
            className="cursor-pointer p-1.5 transition-colors"
            style={{
              color: 'var(--text-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {status === 'success' ? (
          <div className="mt-6 flex flex-col items-center py-6 text-center">
            <CheckCircle2
              className="h-11 w-11"
              style={{ color: 'var(--accent)' }}
              aria-hidden="true"
            />
            <h3 className="mt-3 text-base font-semibold">Message sent!</h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Your message has been delivered to our inbox. Thank you for reaching out!
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetForm}
                className="cursor-pointer px-4 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderWidth: 'var(--border-width)',
                  borderStyle: 'solid',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                Send another
              </button>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer px-4 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Your Name
                </label>
                <input
                  ref={nameInputRef}
                  id="contact-name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Subhasish Manna"
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Email Address
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-xs outline-none"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="contact-subject"
                  className="block text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Subject / Topic
                </label>
                <div className="flex flex-wrap gap-1">
                  {ISSUE_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setSubject(topic)}
                      className="cursor-pointer px-2 py-0.5 text-[10px] font-medium transition-colors"
                      style={{
                        backgroundColor:
                          subject === topic ? 'var(--accent)' : 'var(--bg-canvas)',
                        color:
                          subject === topic ? 'var(--on-accent)' : 'var(--text-secondary)',
                        borderWidth: '1px',
                        borderStyle: 'solid',
                        borderColor:
                          subject === topic ? 'var(--accent)' : 'var(--border-subtle)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="contact-subject"
                name="title"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Describe the topic or issue briefly"
                className="w-full px-3 py-2 text-xs outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="mb-1 block text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Message
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us what happened or how we can help..."
                className="w-full resize-y px-3 py-2 text-xs leading-relaxed outline-none"
                style={inputStyle}
              />
            </div>

            {status === 'error' && errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderWidth: 'var(--border-width)',
                  borderStyle: 'solid',
                  borderColor: 'var(--danger)',
                  borderRadius: 'var(--radius-control)',
                  color: 'var(--text-primary)',
                }}
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--danger)' }}
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer px-3.5 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderWidth: 'var(--border-width)',
                  borderStyle: 'solid',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={status === 'submitting'}
                className="flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-opacity disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{status === 'submitting' ? 'Sending...' : 'Send Message'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
