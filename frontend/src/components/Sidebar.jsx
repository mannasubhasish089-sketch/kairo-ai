import { useState } from 'react';
import {
  Check,
  Compass,
  Image as ImageIcon,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';

export function Sidebar({
  activeSection,
  onSelectSection,
  threads,
  activeThreadId,
  activeImageThreadId,
  searchQuery,
  onSearchChange,
  onNewChat,
  onNewImage,
  onSelectThread,
  onRenameThread,
  onDeleteThread,
  onStartTour,
  onOpenSettings,
  onOpenContact,
  health,
  isOpen,
  onClose,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');

  const beginEdit = (thread) => {
    setEditingId(thread.thread_id);
    setDraftTitle(thread.title);
  };

  const commitEdit = async (threadId) => {
    const trimmed = draftTitle.trim();
    setEditingId(null);
    if (!trimmed) return;
    await onRenameThread(threadId, trimmed);
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Conversation history"
        data-tour="sidebar-history"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r transition-transform duration-200 md:static md:z-10 md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
          backdropFilter: 'blur(var(--surface-blur))',
        }}
      >
        <div className="flex items-center justify-between gap-2 p-3">
          <button
            type="button"
            onClick={activeSection === 'image' && onNewImage ? onNewImage : onNewChat}
            className="flex flex-1 cursor-pointer items-center justify-center gap-2 px-3 py-2 text-sm font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderWidth: 'var(--border-width)',
              borderStyle: 'solid',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{activeSection === 'image' ? 'New image' : 'New chat'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="cursor-pointer rounded-lg p-2 md:hidden"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 px-3 pb-2.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection('chat');
              onClose();
            }}
            className="flex cursor-pointer items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: activeSection === 'chat' ? 'var(--accent)' : 'var(--bg-canvas)',
              color: activeSection === 'chat' ? 'var(--on-accent)' : 'var(--text-secondary)',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: activeSection === 'chat' ? 'var(--accent)' : 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chat</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('image');
              onClose();
            }}
            className="flex cursor-pointer items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: activeSection === 'image' ? 'var(--accent)' : 'var(--bg-canvas)',
              color: activeSection === 'image' ? 'var(--on-accent)' : 'var(--text-secondary)',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: activeSection === 'image' ? 'var(--accent)' : 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Image</span>
          </button>
        </div>

        <div className="px-3 pb-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search history..."
              aria-label="Search history"
              className="w-full rounded-lg border py-1.5 pr-3 pl-8 text-xs transition-colors"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-1" aria-label="Saved history">
          {threads.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              {searchQuery.trim() ? 'No matching history found.' : 'No saved history yet.'}
            </p>
          ) : (
            <ul className="space-y-1" role="list">
              {threads.map((thread) => {
                const isImageItem = thread.kind === 'image';
                const isActive = isImageItem
                  ? thread.thread_id === activeImageThreadId && activeSection === 'image'
                  : thread.thread_id === activeThreadId && activeSection === 'chat';
                const isEditing = editingId === thread.thread_id;

                return (
                  <li key={thread.thread_id} className="group relative">
                    {isEditing ? (
                      <div
                        className="flex items-center gap-1 rounded-lg border px-2 py-1.5"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--accent)',
                        }}
                      >
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitEdit(thread.thread_id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          aria-label="Rename conversation"
                          className="no-focus-ring min-w-0 flex-1 bg-transparent text-xs outline-none"
                          style={{ color: 'var(--text-primary)' }}
                        />
                        <button
                          type="button"
                          onClick={() => commitEdit(thread.thread_id)}
                          aria-label="Save title"
                          className="cursor-pointer rounded p-1"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div
                        className="flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors"
                        style={{
                          backgroundColor: isActive ? 'var(--bg-surface-hover)' : 'transparent',
                          color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectThread(thread.thread_id, thread.kind)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                        >
                          {isImageItem ? (
                            thread.preview_image ? (
                              <span
                                className="h-7 w-7 shrink-0 overflow-hidden rounded-md border"
                                style={{ borderColor: 'var(--border-strong)' }}
                              >
                                <img
                                  src={thread.preview_image}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              </span>
                            ) : (
                              <ImageIcon
                                className="h-3.5 w-3.5 shrink-0"
                                style={{ color: 'var(--accent)' }}
                                aria-hidden="true"
                              />
                            )
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{thread.title}</span>
                            {isImageItem && (
                              <span
                                className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium"
                                style={{ color: 'var(--accent)' }}
                              >
                                <ImageIcon className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>
                                  Image{thread.message_count > 1 ? ` · ${thread.message_count}` : ''}
                                </span>
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={() => beginEdit(thread)}
                            aria-label={`Rename ${thread.title}`}
                            className="cursor-pointer rounded p-1 hover:opacity-100"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteThread(thread.thread_id)}
                            aria-label={`Delete ${thread.title}`}
                            className="cursor-pointer rounded p-1 hover:opacity-100"
                            style={{ color: 'var(--danger)' }}
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        <div
          className="space-y-1.5 border-t px-3 py-2.5 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartTour();
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderWidth: 'var(--border-width)',
              borderStyle: 'solid',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Compass className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span>Website Tour</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="flex cursor-pointer items-center gap-1.5 px-2.5 py-2 text-left text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Settings className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span className="truncate">Settings</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenContact();
              }}
              className="flex cursor-pointer items-center gap-1.5 px-2.5 py-2 text-left text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Mail className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span className="truncate">Contact Us</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
