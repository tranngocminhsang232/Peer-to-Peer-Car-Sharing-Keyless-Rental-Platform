'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '../../../../lib/auth-context';
import { createReviewApi, fetchCsrfToken } from '../../../../lib/api';

export default function TripReviewPage({ params }: { params?: { id?: string } }) {
  const routerParams = useParams();
  const id = (routerParams?.id as string) || (params as any)?.id || '';
  const router = useRouter();
  const { csrfToken } = useAuth();

  const [score, setScore] = useState(5);
  const [comment, setComment] = useState(
    'Xe chạy rất êm, sạch sẽ, chủ xe giao xe đúng giờ và nhiệt tình!',
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      await createReviewApi(
        id,
        {
          score,
          comment,
        },
        token,
      );

      // Đánh giá thành công
      router.push(`/trips/${id}?reviewed=success`);
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Không thể gửi đánh giá. Vui lòng kiểm tra chuyến đi đã hoàn thành chưa!',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="site-container py-8 max-w-md mx-auto">
      <div className="mb-6">
        <Link href={`/trips/${id}`} className="text-xs text-blue-600 hover:underline">
          ← Quay lại chi tiết chuyến đi
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">Đánh giá chuyến đi</h1>
        <p className="text-sm text-slate-500">
          Đóng góp phản hồi giúp cải thiện trải nghiệm dịch vụ.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Đánh giá số sao (Rating)
          </label>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                type="button"
                key={star}
                onClick={() => setScore(star)}
                className={`text-2xl transition-transform hover:scale-125 ${
                  star <= score ? 'text-amber-400' : 'text-slate-200'
                }`}
              >
                ★
              </button>
            ))}
            <span className="text-xs font-bold text-slate-700 ml-2">{score} / 5 sao</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Nhận xét chi tiết
          </label>
          <textarea
            rows={4}
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Chia sẻ cảm nhận về chuyến đi, chất lượng xe và thái độ chủ xe..."
            className="w-full rounded-xl border border-slate-300 p-2.5 text-xs focus:border-blue-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm mt-2"
        >
          {submitting ? 'Đang gửi đánh giá...' : 'Gửi đánh giá chuyến đi'}
        </button>
      </form>
    </main>
  );
}
