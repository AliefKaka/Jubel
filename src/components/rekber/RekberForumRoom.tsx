import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';

interface Message {
  id: string;
  sender_id: string | null;
  is_system_message: boolean;
  message_text: string;
  created_at: string;
}

interface Props {
  forumId: string;
  transactionId: string;
  buyerId: string;
  initialStatus: 'active' | 'closed';
}

export function RekberForumRoom({ forumId, transactionId, buyerId, initialStatus }: Props) {
  const { profile } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [forumStatus, setForumStatus] = useState<'active' | 'closed'>(initialStatus);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase
      .from('rekber_messages')
      .select('id, sender_id, is_system_message, message_text, created_at')
      .eq('forum_id', forumId)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (data) setMessages(data as Message[]);
      });

    const channel = supabase
      .channel(`rekber-forum-${forumId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'rekber_messages', filter: `forum_id=eq.${forumId}` },
        (payload) => setMessages((prev) => [...prev, payload.new as Message])
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rekber_forums', filter: `id=eq.${forumId}` },
        (payload) => setForumStatus((payload.new as { status: 'active' | 'closed' }).status)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [forumId]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || forumStatus !== 'active' || !profile) return;
    await supabase.from('rekber_messages').insert({
      forum_id: forumId,
      sender_id: profile.id,
      message_text: text.trim(),
    });
    setText('');
  };

  const handleBuyerConfirm = async () => {
    if (!window.confirm('Pastikan akun sudah aman sepenuhnya. Dana akan langsung dilepas dan forum ditutup. Lanjutkan?')) {
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.rpc('confirm_transaction_by_buyer', {
      p_transaction_id: transactionId,
    });
    setSubmitting(false);
    if (error) alert(`Gagal mengonfirmasi: ${error.message}`);
  };

  const isBuyer = profile?.id === buyerId;

  return (
    <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <span className="font-semibold">Forum Rekber Otomatis</span>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            forumStatus === 'active'
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-slate-700 text-slate-300'
          }`}
        >
          {forumStatus === 'active' ? 'AKTIF' : 'TERTUTUP'}
        </span>
      </div>

      <div className="h-96 space-y-3 overflow-y-auto p-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-lg p-3 text-sm ${
              m.is_system_message
                ? 'border border-amber-500/30 bg-amber-500/10 text-amber-200'
                : m.sender_id === profile?.id
                ? 'ml-auto max-w-[75%] bg-indigo-600 text-white'
                : 'max-w-[75%] bg-slate-800 text-slate-100'
            }`}
          >
            {m.message_text}
          </div>
        ))}
      </div>

      {forumStatus === 'active' && isBuyer && (
        <div className="border-t border-slate-800 bg-slate-900/60 p-3">
          <button
            type="button"
            disabled={submitting}
            onClick={handleBuyerConfirm}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {submitting ? 'Memproses Pelepasan Dana...' : 'Konfirmasi Selesai & Lepaskan Dana'}
          </button>
        </div>
      )}

      <form onSubmit={sendMessage} className="flex gap-2 border-t border-slate-800 p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={forumStatus !== 'active'}
          placeholder={forumStatus === 'active' ? 'Tulis pesan di forum rekber...' : 'Forum telah ditutup.'}
          className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-1 ring-slate-700 focus:ring-indigo-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={forumStatus !== 'active'}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          Kirim
        </button>
      </form>
    </div>
  );
}
