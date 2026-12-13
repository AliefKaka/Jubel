import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { RekberForumRoom } from '../components/rekber/RekberForumRoom';

interface ForumRecord {
  id: string;
  transaction_id: string;
  buyer_id: string;
  status: 'active' | 'closed';
}

export function ForumDetailPage() {
  const { transactionId } = useParams();
  const [forum, setForum] = useState<ForumRecord | null>(null);

  useEffect(() => {
    if (!transactionId) return;
    supabase
      .from('rekber_forums')
      .select('id, transaction_id, buyer_id, status')
      .eq('transaction_id', transactionId)
      .single()
      .then(({ data }) => {
        if (data) setForum(data as ForumRecord);
      });
  }, [transactionId]);

  if (!forum) {
    return <div className="mx-auto max-w-3xl p-6 text-sm text-slate-400">Forum belum tersedia atau transaksi belum dibayar.</div>;
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <RekberForumRoom
        forumId={forum.id}
        transactionId={forum.transaction_id}
        buyerId={forum.buyer_id}
        initialStatus={forum.status}
      />
    </div>
  );
}
