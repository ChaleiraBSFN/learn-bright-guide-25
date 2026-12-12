import { useEffect, useState, useCallback, useRef, useMemo, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Heart, MessageCircle, Plus, Coins, Image as ImageIcon, BookOpen, Lightbulb, HelpCircle, Loader2, Trash2, Send, ShieldCheck, X, ArrowUpDown, Users, Sparkles } from 'lucide-react';
import { PageHero } from '@/components/ui-lb/PageHero';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { SEO } from '@/components/SEO';
import { formatDistanceToNow } from 'date-fns';
import { ptBR, enUS, es, fr, de, it, ja, zhCN, ru } from 'date-fns/locale';
import { tx } from "@/i18n/tx";

type PostType = 'exercise' | 'photo' | 'solution' | 'doubt';
type SortMode = 'recent' | 'likes' | 'comments' | 'buddies';

interface CommunityPost {
  id: string;
  user_id: string;
  type: PostType;
  title: string;
  content: string | null;
  image_url: string | null;
  buddy_count: number;
  like_count: number;
  comment_count: number;
  created_at: string;
  author?: { display_name: string | null; avatar_url: string | null } | null;
  has_liked?: boolean;
}

interface CommunityComment {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  author?: { display_name: string | null; avatar_url: string | null } | null;
}

const LOCALES: Record<string, any> = { 'pt-BR': ptBR, en: enUS, es, fr, de, it, ja, zh: zhCN, ru };

export default function Community() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [filter, setFilter] = useState<'all' | PostType>('all');
  const [sort, setSort] = useState<SortMode>('recent');
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [donateFor, setDonateFor] = useState<CommunityPost | null>(null);


  const locale = LOCALES[i18n.language] || enUS;
  const timeAgo = (iso: string) => { try { return formatDistanceToNow(new Date(iso), { addSuffix: true, locale }); } catch { return ''; } };

  const TYPE_META: Record<PostType, { label: string; icon: any; color: string; tint: string }> = useMemo(() => ({
    exercise: { label: t('community.typeExercise'), icon: BookOpen, color: 'text-primary', tint: '217 91% 60%' },
    solution: { label: t('community.typeSolution'), icon: Lightbulb, color: 'text-emerald-500', tint: '160 70% 42%' },
    doubt: { label: t('community.typeDoubt'), icon: HelpCircle, color: 'text-amber-500', tint: '38 92% 55%' },
    photo: { label: t('community.typePhoto'), icon: ImageIcon, color: 'text-violet-500', tint: '262 83% 64%' },
  }), [t]);

  const loadPosts = useCallback(async () => {
    // O feed é restrito a contas autenticadas (política de privacidade/LGPD).
    if (!user) { setPosts([]); setLoading(false); return; }
    setLoading(true);
    let q = supabase.from('community_posts').select('*').limit(50);

    if (filter !== 'all') q = q.eq('type', filter);
    // sort
    if (sort === 'recent') q = q.order('created_at', { ascending: false });
    else if (sort === 'likes') q = q.order('like_count', { ascending: false }).order('created_at', { ascending: false });
    else if (sort === 'comments') q = q.order('comment_count', { ascending: false }).order('created_at', { ascending: false });
    else if (sort === 'buddies') q = q.order('buddy_count', { ascending: false }).order('created_at', { ascending: false });

    const { data, error } = await q;
    if (error) { console.error(error); setLoading(false); return; }

    const ids = (data || []).map(p => p.user_id);
    const { data: profiles } = ids.length
      ? await supabase.from('profiles').select('user_id, display_name, avatar_url').in('user_id', ids)
      : { data: [] as any[] };
    const profMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));

    let liked = new Set<string>();
    if (user) {
      const { data: likes } = await supabase
        .from('community_likes').select('post_id').eq('user_id', user.id)
        .in('post_id', (data || []).map(p => p.id));
      liked = new Set((likes || []).map((l: any) => l.post_id));
    }

    setPosts((data || []).map(p => ({
      ...p,
      type: p.type as PostType,
      author: profMap.get(p.user_id) || null,
      has_liked: liked.has(p.id),
    })));
    setLoading(false);
  }, [filter, sort, user]);

  useEffect(() => { loadPosts(); }, [loadPosts]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel('community-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'community_posts' }, () => loadPosts())
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'community_posts' }, () => loadPosts())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [loadPosts, user]);


  const toggleLike = async (post: CommunityPost) => {
    if (!user) { toast.error(t('community.likeLogin')); return; }
    if (post.has_liked) {
      await supabase.from('community_likes').delete().eq('post_id', post.id).eq('user_id', user.id);
      setPosts(prev => prev.map(p => p.id === post.id ? { ...p, has_liked: false, like_count: Math.max(0, p.like_count - 1) } : p));
    } else {
      const { error } = await supabase.from('community_likes').insert({ post_id: post.id, user_id: user.id });
      if (error) return;
      setPosts(prev => prev.map(p => p.id === post.id ? { ...p, has_liked: true, like_count: p.like_count + 1 } : p));
    }
  };

  const donateBuddy = async (post: CommunityPost, amount: number) => {
    if (!user) { toast.error(t('community.donateLogin')); return; }
    if (post.user_id === user.id) { toast.info(t('community.donateSelf')); return; }
    const qty = Math.max(1, Math.min(100, Math.round(amount) || 1));
    const { data, error } = await supabase.rpc('donate_buddy', { _post_id: post.id, _amount: qty });
    if (error) { toast.error(error.message.includes('Insufficient') ? t('community.donateInsufficient') : t('community.donateError')); return; }
    setPosts(prev => prev.map(p => p.id === post.id ? { ...p, buddy_count: p.buddy_count + qty } : p));
    window.dispatchEvent(new CustomEvent('credits_changed', { detail: { newTotal: data } }));
    toast.success(t('community.donateSuccessN', { count: qty }));
    setDonateFor(null);
  };


  const deletePost = async (post: CommunityPost) => {
    if (!confirm(t('community.deleteConfirm'))) return;
    const { error } = await supabase.from('community_posts').delete().eq('id', post.id);
    if (error) { toast.error(t('community.deleteError')); return; }
    setPosts(prev => prev.filter(p => p.id !== post.id));
  };

  const FILTERS = [
    { k: 'all', label: t('community.filterAll'), tint: '217 91% 60%', icon: Sparkles },
    { k: 'exercise', label: t('community.filterExercise'), tint: '217 91% 60%', icon: BookOpen },
    { k: 'solution', label: t('community.filterSolution'), tint: '160 70% 42%', icon: Lightbulb },
    { k: 'doubt', label: t('community.filterDoubt'), tint: '38 92% 55%', icon: HelpCircle },
    { k: 'photo', label: t('community.filterPhoto'), tint: '262 83% 64%', icon: ImageIcon },
  ] as const;

  return (
    <div className="min-h-screen bg-background">
      <SEO title={`${t('community.title')} — Studdy Buddy`} description={t('community.bannerDesc')} path="/community" />

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-24 pt-4">
        <PageHero
          onBack={() => navigate('/')}
          right={user && (
            <Button onClick={() => setCreateOpen(true)} className="gap-2 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 font-bold text-white shadow-lg hover:opacity-95">
              <Plus className="h-4 w-4" /> {t('community.postButton')}
            </Button>
          )}
          tone="violet"
          badge={t('community.title')}
          icon={Users}
          title={t('community.heroTitle', 'Aprenda junto')}
          highlight={t('community.heroHighlight', 'com a galera.')}
          subtitle={t('community.bannerDesc')}
        />

        <div className="sticky top-0 z-20 -mx-4 space-y-2 border-b border-foreground/10 bg-background/95 px-4 py-3">
          <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {FILTERS.map(({ k, label, tint, icon: Icon }) => {
              const on = filter === k;
              return (
                <button key={k} type="button" onClick={() => setFilter(k as any)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-all ${on ? 'text-white shadow-md' : 'bg-card text-muted-foreground ring-1 ring-foreground/10 hover:text-foreground'}`}
                  style={on ? { background: `linear-gradient(135deg, hsl(${tint}), hsl(${tint} / 0.7))` } : undefined}>
                  <Icon className="h-4 w-4" />{label}
                </button>
              );
            })}
            <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
              <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
              <Select value={sort} onValueChange={v => setSort(v as SortMode)}>
                <SelectTrigger className="h-9 w-auto min-w-[150px] rounded-full text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">🕒 {t('community.sortRecent')}</SelectItem>
                  <SelectItem value="likes">❤️ {t('community.sortLikes')}</SelectItem>
                  <SelectItem value="comments">💬 {t('community.sortComments')}</SelectItem>
                  <SelectItem value="buddies">🪙 {t('community.sortBuddies')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {!user && (
          <div className="tint-card p-6 text-center" style={{ '--tint': '262 83% 64%' } as CSSProperties}>
            <p className="mb-3 text-muted-foreground">{t('community.loginPrompt')}</p>
            <Button className="rounded-full" onClick={() => navigate('/auth')}>{t('community.login')}</Button>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-3xl bg-muted" />)}</div>
        ) : !user ? null : posts.length === 0 ? (
          <div className="solid-card p-10 text-center text-muted-foreground">{t('community.empty')}</div>
        ) : (
          <div className="space-y-4">
            {posts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                meta={TYPE_META[post.type]}
                currentUserId={user?.id}
                timeAgo={timeAgo}
                onLike={() => toggleLike(post)}
                onDonate={() => setDonateFor(post)}
                onDelete={() => deletePost(post)}
                onToggleComments={() => setOpenCommentsFor(openCommentsFor === post.id ? null : post.id)}
                commentsOpen={openCommentsFor === post.id}
                onCommentAdded={() => setPosts(prev => prev.map(p => p.id === post.id ? { ...p, comment_count: p.comment_count + 1 } : p))}
                onCommentRemoved={() => setPosts(prev => prev.map(p => p.id === post.id ? { ...p, comment_count: Math.max(0, p.comment_count - 1) } : p))}
              />
            ))}
          </div>
        )}
      </main>

      <CreatePostDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); loadPosts(); }} />
      <DonateDialog post={donateFor} onClose={() => setDonateFor(null)} onConfirm={(qty) => donateFor && donateBuddy(donateFor, qty)} />
    </div>
  );
}

// ============ Donate dialog ============
function DonateDialog({ post, onClose, onConfirm }: { post: CommunityPost | null; onClose: () => void; onConfirm: (qty: number) => void }) {
  const { t } = useTranslation();
  const [qty, setQty] = useState(1);
  const [sending, setSending] = useState(false);

  useEffect(() => { if (post) { setQty(1); setSending(false); } }, [post]);

  return (
    <Dialog open={!!post} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Coins className="h-5 w-5 text-amber-500" /> {t('community.donateTitle')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground line-clamp-2">{post?.title}</p>
          <Label htmlFor="donate-qty">{t('community.donateAmount')}</Label>
          <Input
            id="donate-qty"
            type="number"
            min={1}
            max={100}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
          />
          <div className="flex gap-2">
            {[1, 5, 10, 25].map(v => (
              <Button key={v} type="button" variant={qty === v ? 'default' : 'outline'} size="sm" className="flex-1" onClick={() => setQty(v)}>
                {v}
              </Button>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel', 'Cancelar')}</Button>
          <Button
            disabled={sending}
            onClick={() => { setSending(true); onConfirm(qty); }}
            className="gap-1.5"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Coins className="h-4 w-4" />}
            {t('community.donateConfirm', { count: qty })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


// ============ Post card ============
function PostCard({ post, meta, currentUserId, timeAgo, onLike, onDonate, onDelete, onToggleComments, commentsOpen, onCommentAdded, onCommentRemoved }: {
  post: CommunityPost;
  meta: { label: string; icon: any; color: string; tint: string };
  currentUserId?: string;
  timeAgo: (iso: string) => string;
  onLike: () => void;
  onDonate: () => void;
  onDelete: () => void;
  onToggleComments: () => void;
  commentsOpen: boolean;
  onCommentAdded: () => void;
  onCommentRemoved: () => void;
}) {
  const { t } = useTranslation();
  const Icon = meta.icon;
  const isOwn = currentUserId === post.user_id;
  const initial = (post.author?.display_name || 'U').charAt(0).toUpperCase();

  return (
    <article className="tint-card" style={{ '--tint': meta.tint } as CSSProperties}>
      <div className="p-4 flex items-center gap-3">
        <Avatar className="h-11 w-11 ring-2 ring-background">
          {post.author?.avatar_url && <AvatarImage src={post.author.avatar_url} />}
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm truncate">{post.author?.display_name || t('community.student')}</span>
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-white" style={{ background: `hsl(${meta.tint})` }}>
              <Icon className="h-3 w-3" /> {meta.label}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{timeAgo(post.created_at)}</p>
        </div>
        {isOwn && (
          <Button variant="ghost" size="icon" onClick={onDelete} aria-label={t('community.remove')}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        )}
      </div>

      <div className="px-4 pb-3">
        <h2 className="mb-1 font-display text-lg font-bold md:text-xl">{post.title}</h2>
        {post.content && <p className="text-sm whitespace-pre-wrap text-foreground/90">{post.content}</p>}
      </div>

      {post.image_url && (
        <img src={post.image_url} alt={post.title} loading="lazy" className="mx-4 mb-1 max-h-[500px] w-[calc(100%-2rem)] rounded-2xl bg-background/40 object-contain" />
      )}

      <div className="flex items-center gap-1.5 px-3 py-2.5">
        <Button variant="ghost" size="sm" onClick={onLike} className={`gap-1.5 rounded-full ${post.has_liked ? 'bg-rose-500/15 text-rose-500' : ''}`}>
          <Heart className={`h-4 w-4 ${post.has_liked ? 'fill-current' : ''}`} />
          {post.like_count}
        </Button>
        <Button variant="ghost" size="sm" onClick={onToggleComments} className={`gap-1.5 ${commentsOpen ? 'text-primary' : ''}`}
          aria-label={commentsOpen ? t('community.hideComments') : t('community.showComments')}>
          <MessageCircle className="h-4 w-4" />
          {post.comment_count}
        </Button>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={onDonate} disabled={isOwn} className="gap-1.5 rounded-full border-amber-500/40 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20">
          <Coins className="h-4 w-4" /> {t('community.donate')} · {post.buddy_count}
        </Button>
      </div>

      {commentsOpen && (
        <CommentsThread postId={post.id} currentUserId={currentUserId} onAdded={onCommentAdded} onRemoved={onCommentRemoved} onClose={onToggleComments} timeAgo={timeAgo} />
      )}
    </article>
  );
}

// ============ Comments ============
function CommentsThread({ postId, currentUserId, onAdded, onRemoved, onClose, timeAgo }: { postId: string; currentUserId?: string; onAdded: () => void; onRemoved: () => void; onClose: () => void; timeAgo: (iso: string) => string }) {
  const { t } = useTranslation();
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('community_comments').select('*').eq('post_id', postId).order('created_at', { ascending: true }).limit(100);
    const ids = (data || []).map(c => c.user_id);
    const { data: profiles } = ids.length
      ? await supabase.from('profiles').select('user_id, display_name, avatar_url').in('user_id', ids)
      : { data: [] as any[] };
    const m = new Map((profiles || []).map((p: any) => [p.user_id, p]));
    setComments((data || []).map(c => ({ ...c, author: m.get(c.user_id) || null })));
  }, [postId]);

  useEffect(() => { load(); }, [load]);

  const send = async () => {
    if (!currentUserId || !text.trim() || sending) return;
    setSending(true);
    const { data, error } = await supabase.from('community_comments').insert({ post_id: postId, user_id: currentUserId, content: text.trim() }).select('*').single();
    setSending(false);
    if (error) { toast.error(t('community.commentError')); return; }
    setText('');
    setComments(prev => [...prev, { ...(data as any), author: null }]);
    onAdded();
    load();
  };

  const remove = async (c: CommunityComment) => {
    const { error } = await supabase.from('community_comments').delete().eq('id', c.id);
    if (error) return;
    setComments(prev => prev.filter(x => x.id !== c.id));
    onRemoved();
  };

  return (
    <div className="space-y-3 border-t border-foreground/10 bg-background/40 px-4 py-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{comments.length} 💬</span>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" /> {t('community.closeComments')}
        </Button>
      </div>
      {comments.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">{t('community.commentFirst')}</p>}
      {comments.map(c => (
        <div key={c.id} className="flex items-start gap-2">
          <Avatar className="h-7 w-7">
            {c.author?.avatar_url && <AvatarImage src={c.author.avatar_url} />}
            <AvatarFallback className="text-xs">{(c.author?.display_name || 'U').charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0 bg-background rounded-lg px-3 py-2 border border-foreground/5">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="font-medium text-xs">{c.author?.display_name || t('community.student')}</span>
              <span className="text-[10px] text-muted-foreground">{timeAgo(c.created_at)}</span>
              {c.user_id === currentUserId && (
                <button onClick={() => remove(c)} className="ml-auto text-destructive/70 hover:text-destructive" aria-label={t('community.remove')}>
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
            <p className="text-sm whitespace-pre-wrap">{c.content}</p>
          </div>
        </div>
      ))}
      {currentUserId && (
        <div className="flex gap-2 pt-1">
          <Input value={text} onChange={e => setText(e.target.value)} placeholder={t('community.commentPlaceholder')} maxLength={2000}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            className="bg-background" />
          <Button onClick={send} disabled={!text.trim() || sending} size="icon" aria-label={tx("Send")}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      )}
    </div>
  );
}

// ============ Create post dialog ============
function CreatePostDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [type, setType] = useState<PostType>('exercise');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [moderating, setModerating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => { setType('exercise'); setTitle(''); setContent(''); setImageFile(null); setImagePreview(null); };

  const onPickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error(t('community.errImageType')); return; }
    if (f.size > 4 * 1024 * 1024) { toast.error(t('community.errImageSize')); return; }
    setImageFile(f);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(f);
  };

  const fileToBase64 = (f: File): Promise<string> => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(f);
  });

  const submit = async () => {
    if (!user) { toast.error(t('community.errLogin')); return; }
    if (!title.trim()) { toast.error(t('community.errTitle')); return; }
    setSubmitting(true);

    try {
      let imageUrl: string | null = null;

      if (imageFile) {
        setModerating(true);
        const b64 = await fileToBase64(imageFile);
        const { data: modData, error: modErr } = await supabase.functions.invoke('moderate-community-image', { body: { imageBase64: b64 } });
        setModerating(false);
        if (modErr) { toast.error(t('community.modFail')); setSubmitting(false); return; }
        if (!modData?.safe) {
          toast.error(t('community.imgRejected'), { description: modData?.reason || t('community.imgRejectedDefault') });
          setSubmitting(false);
          return;
        }
        if (!modData?.imageUrl) { toast.error(t('community.errUpload')); setSubmitting(false); return; }
        // Upload is performed server-side after moderation passes.
        imageUrl = modData.imageUrl as string;
      }


      const { error } = await supabase.from('community_posts').insert({
        user_id: user.id, type, title: title.trim(),
        content: content.trim() || null, image_url: imageUrl,
      });
      if (error) { toast.error(t('community.publishError')); setSubmitting(false); return; }

      toast.success(t('community.published'));
      reset();
      onCreated();
    } catch (e) {
      console.error(e);
      toast.error(t('community.unexpectedError'));
    } finally {
      setSubmitting(false);
      setModerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && (onClose(), reset())}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('community.newPost')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>{t('community.type')}</Label>
            <Select value={type} onValueChange={v => setType(v as PostType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="exercise">📚 {t('community.typeExercise')}</SelectItem>
                <SelectItem value="solution">💡 {t('community.typeSolution')}</SelectItem>
                <SelectItem value="doubt">❓ {t('community.typeDoubt')}</SelectItem>
                <SelectItem value="photo">📷 {t('community.typePhoto')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('community.titleLabel')} *</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder={t('community.titlePh')} />
          </div>

          <div className="space-y-2">
            <Label>{t('community.descLabel')}</Label>
            <Textarea value={content} onChange={e => setContent(e.target.value)} maxLength={5000} placeholder={t('community.descPh')} rows={5} />
          </div>

          <div className="space-y-2">
            <Label>{t('community.imageOptional')}</Label>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            {imagePreview ? (
              <div className="relative rounded-lg border-2 overflow-hidden">
                <img src={imagePreview} alt={tx("Preview")} className="w-full max-h-64 object-contain bg-muted/30" />
                <Button type="button" variant="destructive" size="sm" className="absolute top-2 right-2"
                  onClick={() => { setImageFile(null); setImagePreview(null); if (fileRef.current) fileRef.current.value = ''; }}>
                  {t('community.remove')}
                </Button>
              </div>
            ) : (
              <Button type="button" variant="outline" className="w-full border-dashed border-2 py-6" onClick={() => fileRef.current?.click()}>
                <ImageIcon className="h-4 w-4 mr-2" /> {t('community.attachImage')}
              </Button>
            )}
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> {t('community.imageNotice')}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { onClose(); reset(); }} disabled={submitting}>{t('community.cancel')}</Button>
          <Button onClick={submit} disabled={submitting || !title.trim()}>
            {moderating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('community.verifying')}</> : submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('community.publishing')}</> :
             t('community.publish')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}