import { Helmet } from 'react-helmet-async';
import HeroSection from '../../components/marketing/HeroSection';
import ProductWorkflow from '../../components/marketing/ProductWorkflow';
import ProductSuiteShowcase from '../../components/marketing/ProductSuiteShowcase';
import BuiltForTeams from '../../components/marketing/BuiltForTeams';
import IndiaReadyOperations from '../../components/marketing/IndiaReadyOperations';
import OnboardingTimeline from '../../components/marketing/OnboardingTimeline';
import PricingPreview from '../../components/marketing/PricingPreview';
import FaqAccordion from '../../components/marketing/FaqAccordion';
import CtaBanner from '../../components/marketing/CtaBanner';

export default function HomePage() {
  return (
    <>
      <Helmet>
        <title>INFINIDINE — The Operating System for Modern Cafés</title>
        <meta
          name="description"
          content="From the first table QR scan to the final GST invoice, manage every part of your café with one intelligent operating system. QR menu, POS register, kitchen display, and multi-outlet management."
        />
        <link rel="canonical" href="https://infinidine.vercel.app/" />
      </Helmet>

      <div>
        {/* Section 1: Hero */}
        <HeroSection />

        {/* Section 2: Product Workflow */}
        <ProductWorkflow />

        {/* Section 3: Product Suite Showcase */}
        <ProductSuiteShowcase />

        {/* Section 4: Built for Different Teams */}
        <BuiltForTeams />

        {/* Section 5: India-Ready Operations */}
        <IndiaReadyOperations />

        {/* Section 6: Getting Started Onboarding */}
        <OnboardingTimeline />

        {/* Section 7: Pricing Preview */}
        <PricingPreview />

        {/* Section 8: FAQ Accordion */}
        <FaqAccordion />

        {/* Section 9: Final CTA Banner */}
        <CtaBanner />
      </div>
    </>
  );
}
