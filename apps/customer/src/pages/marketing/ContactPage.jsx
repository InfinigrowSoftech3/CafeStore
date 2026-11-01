import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Send,
  Loader2,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import api from '../../services/api';

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    cafeName: '',
    city: '',
    outlets: '1 Outlet',
    message: '',
    hp_field: '', // Honeypot spam trap
  });

  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // 'idle' | 'submitting' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('');

  const validate = () => {
    const errs = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      errs.name = 'Please enter your full name.';
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailPattern.test(formData.email.trim())) {
      errs.email = 'Please enter a valid work or personal email.';
    }

    const cleanPhone = formData.phone.replace(/[\s\-()]/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      errs.phone = 'Please enter a valid 10-digit phone or WhatsApp number.';
    }

    if (!formData.cafeName.trim() || formData.cafeName.trim().length < 2) {
      errs.cafeName = 'Please enter your café or restaurant brand name.';
    }

    if (!formData.city.trim() || formData.city.trim().length < 2) {
      errs.city = 'Please enter your city (e.g. Bangalore, Mumbai, Delhi).';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Check honeypot: if filled, quietly drop without submitting
    if (formData.hp_field) {
      setStatus('success');
      return;
    }

    if (!validate()) {
      return;
    }

    setStatus('submitting');
    setErrorMessage('');

    try {
      const subject = `Demo Request: ${formData.cafeName.trim()} (${formData.city.trim()}) - ${formData.outlets}`;
      const messageBody = [
        `Café / Brand: ${formData.cafeName.trim()}`,
        `Location / City: ${formData.city.trim()}`,
        `Number of Outlets: ${formData.outlets}`,
        `Contact Phone / WhatsApp: ${formData.phone.trim()}`,
        `Contact Email: ${formData.email.trim()}`,
        '',
        'Additional Notes / Requirements:',
        formData.message.trim() || 'Requested a 1-on-1 personalized platform walkthrough.',
      ].join('\n');

      const payload = {
        name: formData.name.trim(),
        contact: formData.email.trim(),
        subject: subject.slice(0, 140),
        message: messageBody,
      };

      await api.post('/contact', payload);
      setStatus('success');
    } catch (err) {
      console.error('Contact submit error:', err);
      const serverErr =
        err?.response?.data?.error ||
        'Unable to submit your demo request at this moment. Please email us directly at support@infinidine.com.';
      setErrorMessage(serverErr);
      setStatus('error');
    }
  };

  return (
    <div className="w-full bg-[#F5F2E9]">
      {/* Header Banner */}
      <section className="pt-32 pb-16 px-6 lg:px-8 border-b border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/5 border border-[#193C32]/10 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#C47B51]" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#193C32]">Connect with Hospitality Experts</span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-sora font-bold text-[#193C32] tracking-tight max-w-3xl mx-auto leading-[1.15]">
            Book a tailored demonstration for your café.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-[#252A27]/80 max-w-2xl mx-auto leading-relaxed">
            See how Infinidine connects your table QR scans, counter billing, kitchen expeditor, and inventory into one intelligent operating system.
          </p>
        </div>
      </section>

      {/* Main Content: 2 Columns */}
      <section className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Context, Trust, Contact Info */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <h2 className="text-2xl font-sora font-bold text-[#193C32] mb-3">
                What happens during your walkthrough?
              </h2>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                We respect your operating hours. Our product specialist conducts a focused 20-minute session structured around your café's specific service style:
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-xl bg-white border border-[#252A27]/10 shadow-xs">
                <div className="w-8 h-8 rounded-lg bg-[#193C32]/10 text-[#193C32] flex items-center justify-center shrink-0 font-sora font-bold text-xs">
                  01
                </div>
                <div>
                  <h3 className="text-sm font-sora font-semibold text-[#193C32]">Workflow & Floor Analysis</h3>
                  <p className="text-xs text-[#252A27]/70 mt-1 leading-relaxed">
                    We review your table layout, counter service rhythm, and current ticket bottleneck points.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-4 rounded-xl bg-white border border-[#252A27]/10 shadow-xs">
                <div className="w-8 h-8 rounded-lg bg-[#193C32]/10 text-[#193C32] flex items-center justify-center shrink-0 font-sora font-bold text-xs">
                  02
                </div>
                <div>
                  <h3 className="text-sm font-sora font-semibold text-[#193C32]">Live Menu & KDS Simulation</h3>
                  <p className="text-xs text-[#252A27]/70 mt-1 leading-relaxed">
                    Watch a simulated guest order route in real-time from phone QR to POS bill and kitchen screen.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-4 rounded-xl bg-white border border-[#252A27]/10 shadow-xs">
                <div className="w-8 h-8 rounded-lg bg-[#193C32]/10 text-[#193C32] flex items-center justify-center shrink-0 font-sora font-bold text-xs">
                  03
                </div>
                <div>
                  <h3 className="text-sm font-sora font-semibold text-[#193C32]">Hardware & GST Setup Plan</h3>
                  <p className="text-xs text-[#252A27]/70 mt-1 leading-relaxed">
                    We verify compatibility with your existing thermal printers, tablets, and Indian GST configuration.
                  </p>
                </div>
              </div>
            </div>

            {/* Direct Contact Cards */}
            <div className="pt-6 border-t border-[#252A27]/10 space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#193C32]">
                Direct Contact Channels
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <a
                  href="mailto:support@infinidine.com"
                  className="p-3.5 rounded-lg bg-white border border-[#252A27]/10 hover:border-[#193C32] transition flex items-center gap-2.5 text-[#252A27]"
                >
                  <Mail className="w-4 h-4 text-[#C47B51] shrink-0" />
                  <div>
                    <div className="font-semibold text-[#193C32]">Support Desk</div>
                    <div className="text-[#252A27]/60">support@infinidine.com</div>
                  </div>
                </a>

                <a
                  href="mailto:sales@infinidine.com"
                  className="p-3.5 rounded-lg bg-white border border-[#252A27]/10 hover:border-[#193C32] transition flex items-center gap-2.5 text-[#252A27]"
                >
                  <Mail className="w-4 h-4 text-[#C47B51] shrink-0" />
                  <div>
                    <div className="font-semibold text-[#193C32]">Sales Team</div>
                    <div className="text-[#252A27]/60">sales@infinidine.com</div>
                  </div>
                </a>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#252A27]/10 text-xs text-[#252A27]/80 space-y-2">
                <div className="flex items-center gap-2 text-[#193C32] font-semibold">
                  <Clock className="w-4 h-4 text-[#C47B51]" />
                  <span>Response Time Guarantee</span>
                </div>
                <p className="leading-relaxed">
                  We reply to all café inquiries within 2 hours on business days (Mon–Sat, 9:00 AM – 7:00 PM IST).
                </p>
              </div>

              {/* Direct self-service link */}
              <div className="p-4 rounded-xl bg-[#193C32]/5 border border-[#193C32]/10 text-xs text-[#193C32]">
                <div className="font-semibold mb-1">Prefer to explore immediately?</div>
                <p className="text-[#252A27]/75 mb-2">
                  You don’t have to wait. Every Infinidine interface is live and open for public testing right now.
                </p>
                <Link
                  to="/demo"
                  className="font-bold inline-flex items-center gap-1 text-[#193C32] hover:underline"
                >
                  <span>Launch Live Demos</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Demo Booking Form */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-2xl border border-[#252A27]/15 p-8 lg:p-10 shadow-xs">
              {status === 'success' ? (
                <div className="text-center py-12 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#193C32]/10 text-[#193C32] flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-8 h-8 text-[#193C32]" />
                  </div>
                  <h3 className="text-2xl font-sora font-bold text-[#193C32]">
                    Demo Request Received
                  </h3>
                  <p className="text-sm text-[#252A27]/75 max-w-md mx-auto leading-relaxed">
                    Thank you, <span className="font-semibold text-[#193C32]">{formData.name}</span>. We've logged your request for <span className="font-semibold text-[#193C32]">{formData.cafeName}</span>.
                  </p>
                  <p className="text-xs text-[#252A27]/60 max-w-sm mx-auto">
                    A dedicated hospitality technology specialist will contact you on WhatsApp / Phone within 2 business hours to schedule your personalized session.
                  </p>
                  <div className="pt-6 flex flex-wrap items-center justify-center gap-4">
                    <Link
                      to="/demo"
                      className="px-6 py-3 rounded-lg bg-[#193C32] text-white text-xs font-semibold hover:bg-[#193C32]/90 transition"
                    >
                      Explore Live Demos Now
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setStatus('idle');
                        setFormData({
                          name: '',
                          email: '',
                          phone: '',
                          cafeName: '',
                          city: '',
                          outlets: '1 Outlet',
                          message: '',
                          hp_field: '',
                        });
                      }}
                      className="px-6 py-3 rounded-lg border border-[#252A27]/20 text-xs font-semibold text-[#252A27] hover:bg-[#F5F2E9] transition"
                    >
                      Submit Another Inquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <div>
                    <h3 className="text-xl font-sora font-bold text-[#193C32] mb-1">
                      Request a 1-on-1 Walkthrough
                    </h3>
                    <p className="text-xs text-[#252A27]/70">
                      Fill out the details below and we’ll prepare a tailored demo tailored to your café setup.
                    </p>
                  </div>

                  {/* Error Notification */}
                  {status === 'error' && errorMessage && (
                    <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Honeypot Spam Trap */}
                  <input
                    type="text"
                    name="hp_field"
                    value={formData.hp_field}
                    onChange={handleChange}
                    className="hidden"
                    tabIndex="-1"
                    autoComplete="off"
                  />

                  {/* Row 1: Name & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#193C32] uppercase tracking-wider mb-1.5">
                        Your Full Name <span className="text-[#C47B51]">*</span>
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="e.g. Vikram Malhotra"
                        className={`w-full px-4 py-2.5 rounded-lg border text-sm text-[#252A27] placeholder-[#252A27]/35 focus:outline-none focus:ring-2 focus:ring-[#193C32]/20 transition ${
                          errors.name ? 'border-red-500 bg-red-50/20' : 'border-[#252A27]/20 focus:border-[#193C32]'
                        }`}
                      />
                      {errors.name && <p className="mt-1 text-[11px] text-red-600">{errors.name}</p>}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#193C32] uppercase tracking-wider mb-1.5">
                        Work or Personal Email <span className="text-[#C47B51]">*</span>
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="vikram@brewhauscafe.com"
                        className={`w-full px-4 py-2.5 rounded-lg border text-sm text-[#252A27] placeholder-[#252A27]/35 focus:outline-none focus:ring-2 focus:ring-[#193C32]/20 transition ${
                          errors.email ? 'border-red-500 bg-red-50/20' : 'border-[#252A27]/20 focus:border-[#193C32]'
                        }`}
                      />
                      {errors.email && <p className="mt-1 text-[11px] text-red-600">{errors.email}</p>}
                    </div>
                  </div>

                  {/* Row 2: Phone & Café Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#193C32] uppercase tracking-wider mb-1.5">
                        Phone / WhatsApp <span className="text-[#C47B51]">*</span>
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="+91 98765 43210"
                        className={`w-full px-4 py-2.5 rounded-lg border text-sm text-[#252A27] placeholder-[#252A27]/35 focus:outline-none focus:ring-2 focus:ring-[#193C32]/20 transition ${
                          errors.phone ? 'border-red-500 bg-red-50/20' : 'border-[#252A27]/20 focus:border-[#193C32]'
                        }`}
                      />
                      {errors.phone && <p className="mt-1 text-[11px] text-red-600">{errors.phone}</p>}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#193C32] uppercase tracking-wider mb-1.5">
                        Café or Restaurant Name <span className="text-[#C47B51]">*</span>
                      </label>
                      <input
                        type="text"
                        name="cafeName"
                        value={formData.cafeName}
                        onChange={handleChange}
                        placeholder="The Artisanal Roast"
                        className={`w-full px-4 py-2.5 rounded-lg border text-sm text-[#252A27] placeholder-[#252A27]/35 focus:outline-none focus:ring-2 focus:ring-[#193C32]/20 transition ${
                          errors.cafeName ? 'border-red-500 bg-red-50/20' : 'border-[#252A27]/20 focus:border-[#193C32]'
                        }`}
                      />
                      {errors.cafeName && <p className="mt-1 text-[11px] text-red-600">{errors.cafeName}</p>}
                    </div>
                  </div>

                  {/* Row 3: City & Number of Outlets */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#193C32] uppercase tracking-wider mb-1.5">
                        City / Location <span className="text-[#C47B51]">*</span>
                      </label>
                      <input
                        type="text"
                        name="city"
                        value={formData.city}
                        onChange={handleChange}
                        placeholder="Bangalore, Karnataka"
                        className={`w-full px-4 py-2.5 rounded-lg border text-sm text-[#252A27] placeholder-[#252A27]/35 focus:outline-none focus:ring-2 focus:ring-[#193C32]/20 transition ${
                          errors.city ? 'border-red-500 bg-red-50/20' : 'border-[#252A27]/20 focus:border-[#193C32]'
                        }`}
                      />
                      {errors.city && <p className="mt-1 text-[11px] text-red-600">{errors.city}</p>}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#193C32] uppercase tracking-wider mb-1.5">
                        Current Number of Outlets
                      </label>
                      <select
                        name="outlets"
                        value={formData.outlets}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 rounded-lg border border-[#252A27]/20 text-sm text-[#252A27] bg-white focus:outline-none focus:border-[#193C32] focus:ring-2 focus:ring-[#193C32]/20 transition"
                      >
                        <option value="1 Outlet">1 Outlet (Single Venue)</option>
                        <option value="2-3 Outlets">2 – 3 Outlets</option>
                        <option value="4-10 Outlets">4 – 10 Outlets</option>
                        <option value="10+ Outlets">10+ Outlets (Chain / Franchise)</option>
                      </select>
                    </div>
                  </div>

                  {/* Row 4: Message / Requirements */}
                  <div>
                    <label className="block text-xs font-semibold text-[#193C32] uppercase tracking-wider mb-1.5">
                      Specific Requirements or Current POS Setup (Optional)
                    </label>
                    <textarea
                      name="message"
                      rows={4}
                      value={formData.message}
                      onChange={handleChange}
                      placeholder="Tell us about your table count, hardware preferences, or any specific challenges you want solved (e.g. recipe costing, kitchen delay notifications)."
                      className="w-full px-4 py-2.5 rounded-lg border border-[#252A27]/20 text-sm text-[#252A27] placeholder-[#252A27]/35 focus:outline-none focus:border-[#193C32] focus:ring-2 focus:ring-[#193C32]/20 transition resize-none"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={status === 'submitting'}
                    className="w-full py-3.5 px-6 rounded-lg bg-[#193C32] text-white font-semibold text-sm hover:bg-[#193C32]/90 disabled:opacity-70 transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    {status === 'submitting' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending Request...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Schedule My Demo</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-2 text-[11px] text-[#252A27]/60">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#193C32]" />
                    <span>Your contact details are strictly confidential. No spam, ever.</span>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
