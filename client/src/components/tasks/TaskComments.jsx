import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  ExternalLink,
  Link as LinkIcon,
  MessageSquare,
  Paperclip,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '../common';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import {
  createComment,
  deleteComment,
  fetchComments,
} from '../../services/commentService';
import { fetchCurrentWorkspace } from '../../services/workspaceService';
import { formatRelativeTime } from '../../utils/taskHelpers';

const getInitials = (name = 'U') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';

function TaskComments({ entityType, entityId }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const fileRef = useRef(null);

  const [comments, setComments] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [posting, setPosting] = useState(false);

  // @Mention autocomplete
  const [mentionQuery, setMentionQuery] = useState(null);

  const loadComments = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    try {
      const [cRes, wRes] = await Promise.all([
        fetchComments(entityType, entityId),
        fetchCurrentWorkspace().catch(() => ({ workspace: null })),
      ]);
      setComments(cRes.comments || []);
      setMembers(
        (wRes.workspace?.members || []).map((m) => ({
          ...(m.user || {}),
          role: m.role,
        }))
      );
    } catch {
      // Keep UI clean if empty/loading error
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  useEffect(() => {
    if (!socket || !entityId) return undefined;

    const handleIncoming = (payload) => {
      if (
        payload?.entityType === entityType &&
        String(payload?.entityId) === String(entityId) &&
        payload?.comment
      ) {
        setComments((prev) => {
          if (prev.some((c) => c._id === payload.comment._id)) return prev;
          return [...prev, payload.comment];
        });
      }
    };

    socket.on('comment:new', handleIncoming);
    return () => {
      socket.off('comment:new', handleIncoming);
    };
  }, [socket, entityType, entityId]);

  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return members
      .filter((m) => m._id && (m.name || m.email))
      .filter(
        (m) =>
          !q ||
          m.name?.toLowerCase().includes(q) ||
          m.email?.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [members, mentionQuery]);

  const handleContentChange = (value) => {
    setContent(value);
    const match = value.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (member) => {
    const firstToken = member.name?.trim().split(/\s+/)[0] || member.email.split('@')[0];
    setContent((prev) =>
      prev.replace(/@([a-zA-Z0-9._-]*)$/, `@${firstToken} `)
    );
    setMentionQuery(null);
  };

  const handleFileAttach = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 120 * 1024) {
      toast.error('Please keep inline file attachments under 120 KB, or attach a URL.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAttachments((prev) => [
        ...prev.slice(0, 4),
        {
          name: file.name,
          url: String(reader.result),
          type: file.type || 'file',
        },
      ]);
    };
    reader.readAsDataURL(file);
  };

  const handleAddLinkAttachment = () => {
    const url = linkUrl.trim();
    const name = linkTitle.trim() || url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      toast.error('Attachment link must start with http:// or https://');
      return;
    }
    setAttachments((prev) => [
      ...prev.slice(0, 4),
      { name, url, type: 'link' },
    ]);
    setLinkTitle('');
    setLinkUrl('');
    setLinkModalOpen(false);
  };

  const handlePost = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    try {
      const res = await createComment({
        entityType,
        entityId,
        content: content.trim(),
        attachments,
      });
      setComments((prev) => {
        if (prev.some((c) => c._id === res.comment._id)) return prev;
        return [...prev, res.comment];
      });
      setContent('');
      setAttachments([]);
      setMentionQuery(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post comment');
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (commentId) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      toast.success('Comment deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete comment');
    }
  };

  return (
    <div className="comments-section">
      <div className="drawer-section-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <MessageSquare size={12} />
        <span>Comments &amp; @Mentions ({comments.length})</span>
      </div>

      {loading ? (
        <p className="form-helper-text">Loading comments...</p>
      ) : comments.length === 0 ? (
        <p className="form-helper-text">
          No comments yet. Mention a teammate with @ to notify them.
        </p>
      ) : (
        <div className="comments-list">
          {comments.map((comment) => {
            const isOwn = String(comment.author?._id) === String(user?._id);
            return (
              <div key={comment._id} className="comment-card">
                <div className="comment-card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div
                      className="user-avatar"
                      style={{ width: '26px', height: '26px', fontSize: '0.68rem' }}
                    >
                      {comment.author?.avatar ? (
                        <img
                          src={comment.author.avatar}
                          alt={comment.author.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        getInitials(comment.author?.name)
                      )}
                    </div>
                    <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                      {comment.author?.name || 'Member'}
                    </span>
                    <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {formatRelativeTime(comment.createdAt)}
                    </span>
                  </div>

                  {isOwn && (
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      onClick={() => handleDelete(comment._id)}
                      aria-label="Delete comment"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>

                <p className="comment-body">{comment.content}</p>

                {Array.isArray(comment.attachments) &&
                  comment.attachments.length > 0 && (
                    <div className="tag-list" style={{ marginTop: '0.45rem' }}>
                      {comment.attachments.map((att, idx) => (
                        <a
                          key={att._id || idx}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={att.url.startsWith('data:') ? att.name : undefined}
                          className="tag-chip font-mono"
                        >
                          <Paperclip size={10} />
                          <span>{att.name}</span>
                          <ExternalLink size={10} />
                        </a>
                      ))}
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handlePost} className="comment-composer">
        {mentionMatches.length > 0 && (
          <div className="mention-popover" role="listbox">
            {mentionMatches.map((m) => (
              <button
                key={m._id}
                type="button"
                className="mention-option"
                onClick={() => insertMention(m)}
              >
                <AtSign size={13} color="var(--accent-mint)" />
                <span style={{ fontWeight: 600 }}>{m.name}</span>
                <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {m.role}
                </span>
              </button>
            ))}
          </div>
        )}

        <textarea
          className="form-control"
          rows={2}
          placeholder="Write a comment... Use @ to mention a teammate"
          value={content}
          onChange={(e) => handleContentChange(e.target.value)}
        />

        {attachments.length > 0 && (
          <div className="tag-list">
            {attachments.map((att, idx) => (
              <span key={idx} className="tag-chip font-mono">
                <Paperclip size={10} />
                <span>{att.name}</span>
                <button
                  type="button"
                  className="tag-chip-remove"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  <X size={10} />
                </button>
              </span>
            ))}
          </div>
        )}

        {linkModalOpen && (
          <div className="project-inline-form">
            <input
              type="text"
              className="form-control"
              placeholder="Label (e.g., Figma Link)"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
            />
            <input
              type="url"
              className="form-control"
              placeholder="https://..."
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleAddLinkAttachment}
            >
              Add Link
            </Button>
          </div>
        )}

        <div className="comment-composer-actions">
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <input
              ref={fileRef}
              type="file"
              onChange={handleFileAttach}
              style={{ display: 'none' }}
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => fileRef.current?.click()}
              title="Attach small file (<= 120 KB)"
            >
              <Paperclip size={14} />
              <span>File</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setLinkModalOpen((v) => !v)}
            >
              <LinkIcon size={14} />
              <span>Link</span>
            </Button>
          </div>

          <Button
            type="submit"
            size="sm"
            variant="primary"
            loading={posting}
            disabled={!content.trim()}
          >
            <Send size={13} />
            <span>Post</span>
          </Button>
        </div>
      </form>
    </div>
  );
}

export default TaskComments;
