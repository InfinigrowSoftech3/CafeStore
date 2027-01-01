import { useEffect, useState } from 'react';
import { ArrowLeft, Camera, ImagePlus, Loader2, Send, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useTenant } from '../../context/TenantContext';
import usePageMeta from '../../hooks/usePageMeta';

const emptyForm = { customerName: '', review: '', rating: 5 };

function Stars({ rating, interactive = false, onChange }) {
  return (
    <div className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        interactive ? (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md p-1 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary"
            aria-label={`${value} star${value === 1 ? '' : 's'}`}
          >
            <Star size={22} fill={value <= rating ? 'currentColor' : 'none'} className={value <= rating ? 'text-theme-warning' : 'text-theme-border-strong'} />
          </button>
        ) : (
          <span key={value} className="p-0.5" aria-hidden="true">
            <Star size={15} fill={value <= rating ? 'currentColor' : 'none'} className={value <= rating ? 'text-theme-warning' : 'text-theme-border-strong'} />
          </span>
        )
      ))}
    </div>
  );
}

export default function GalleryPage() {
  const tenant = useTenant();

  usePageMeta({
    title: 'Community Moments & Guest Photo Wall',
    description: 'Explore photos, reviews, and warm moments shared by our café guests. Capture your experience and share your favorite coffee moments on our wall.',
  });

  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadGallery = async () => {
    try {
      const { data } = await api.get('/gallery');
      setItems(data.items || []);
    } catch (error) {
      toast.error(error.message || 'Unable to load gallery');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGallery();
  }, []);

  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please choose a JPG, PNG, or WEBP photo.');
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Photo must be 5MB or smaller.');
      return;
    }
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!form.customerName.trim() || !form.review.trim()) {
      toast.error('Please enter your name and a short review.');
      return;
    }
    setSubmitting(true);
    try {
      const body = new FormData();
      body.append('customerName', form.customerName.trim());
      body.append('review', form.review.trim());
      body.append('rating', String(form.rating));
      if (photo) body.append('photo', photo);

      const { data } = await api.post('/gallery', body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setItems((current) => [data.item, ...current]);
      setForm(emptyForm);
      setPhoto(null);
      setPreview('');
      toast.success(`Your ${tenant.name} moment is now in the gallery.`);
    } catch (error) {
      toast.error(error.message || 'Unable to publish your review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-theme-background text-theme-text-primary">
      <div className="border-b border-theme-border bg-theme-surface/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link
            to="/menu"
            className="inline-flex min-h-[38px] items-center gap-2 text-sm font-semibold text-theme-text-secondary transition hover:text-theme-text-primary"
          >
            <ArrowLeft size={16} />
            <span>Back to menu</span>
          </Link>
          <span className="text-xs uppercase tracking-widest text-theme-text-primary font-bold">
            Guest Wall
          </span>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-10">
        <section className="grid items-end gap-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-theme-primary-text">{tenant.name} community</p>
            <h1 className="mt-3 max-w-2xl font-display text-4xl font-bold leading-[1.05] text-theme-text-primary">
              Good food looks better together.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-theme-text-secondary">
              See the dishes, beverages, and warm moments our guests have shared. Add yours to the wall.
            </p>
          </div>
          <div className="rounded-3xl bg-theme-primary p-6 text-theme-primary-foreground shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-theme-primary-subtle text-theme-primary-text">
                <Camera size={21} />
              </div>
              <div>
                <div className="font-display text-xl font-bold">Your table, your story</div>
                <div className="mt-1 text-sm opacity-85">Share a photo and tell us how it felt.</div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-12 grid gap-6">
          {loading ? (
            <div className="col-span-full flex min-h-56 items-center justify-center text-theme-text-muted">
              <Loader2 size={28} className="animate-spin text-theme-primary-text" />
            </div>
          ) : items.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-theme-border bg-theme-surface px-6 py-16 text-center shadow-2xs">
              <ImagePlus className="mx-auto text-theme-primary-text" size={32} />
              <h2 className="mt-4 font-display text-2xl font-bold text-theme-text-primary">Be the first on the wall</h2>
              <p className="mt-2 text-sm text-theme-text-secondary">Share your {tenant.name} moment below.</p>
            </div>
          ) : (
            items.map((item) => (
              <article key={item._id} className="group overflow-hidden rounded-2xl border border-theme-border bg-theme-surface shadow-2xs transition hover:border-theme-border-strong">
                <div className="aspect-[4/3] overflow-hidden bg-theme-surface-elevated">
                  <img
                    src={item.imageUrl}
                    alt={`${tenant.name} moment shared by ${item.customerName}`}
                    width={400}
                    height={300}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <Stars rating={item.rating} />
                    <span className="text-xs font-bold uppercase tracking-[0.12em] text-theme-text-muted">
                      {item.customerName}
                    </span>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-theme-text-secondary">“{item.review}”</p>
                </div>
              </article>
            ))
          )}
        </section>

        <section className="mt-14 grid gap-8 rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xs">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-theme-primary-text">Leave a little love</p>
            <h2 className="mt-3 font-display text-4xl font-bold text-theme-text-primary">Add your moment</h2>
            <p className="mt-4 text-sm leading-7 text-theme-text-secondary">
              Tell the next guest what you ordered, who you came with, or what made you stay a little longer.
            </p>
          </div>

          <form onSubmit={submitReview} className="space-y-5">
            <div className="grid gap-5">
              <label className="text-sm font-semibold text-theme-text-primary">
                Your name *
                <input
                  required
                  minLength={2}
                  maxLength={60}
                  value={form.customerName}
                  onChange={(event) => setForm({ ...form, customerName: event.target.value })}
                  className="input-field mt-2 text-base rounded-full"
                  placeholder="Aarav"
                />
              </label>
              <div>
                <div className="text-sm font-semibold text-theme-text-primary">Your rating</div>
                <div className="mt-2">
                  <Stars rating={form.rating} interactive onChange={(rating) => setForm({ ...form, rating })} />
                </div>
              </div>
            </div>

            <label className="block text-sm font-semibold text-theme-text-primary">
              Your review *
              <textarea
                required
                minLength={8}
                maxLength={500}
                value={form.review}
                onChange={(event) => setForm({ ...form, review: event.target.value })}
                className="input-field mt-2 min-h-28 resize-y text-base rounded-2xl"
                placeholder="The pour-over and artisanal sandwich were wonderful..."
              />
            </label>

            <div>
              <div className="text-sm font-semibold text-theme-text-primary">Your photo (optional)</div>
              {preview ? (
                <div className="relative mt-2 overflow-hidden rounded-2xl border border-theme-border bg-theme-background">
                  <img src={preview} alt="Selected preview" width={400} height={200} className="h-48 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => { setPhoto(null); setPreview(''); }}
                    className="absolute right-3 top-3 inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full bg-theme-primary/90 text-theme-primary-foreground hover:bg-theme-primary transition"
                    aria-label="Remove selected photo"
                  >
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-theme-border bg-theme-background px-4 py-8 text-center transition hover:border-theme-primary hover:bg-theme-surface-elevated">
                  <ImagePlus className="text-theme-primary-text" size={26} />
                  <span className="mt-2 text-sm font-semibold text-theme-text-primary">Choose a photo</span>
                  <span className="mt-1 text-xs text-theme-text-muted">JPG, PNG, or WEBP up to 5MB</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} className="sr-only" />
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-7 rounded-full shadow-2xs"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              <span>{submitting ? 'Publishing...' : 'Publish review'}</span>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
