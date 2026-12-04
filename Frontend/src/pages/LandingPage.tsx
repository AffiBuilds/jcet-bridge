import React, { Suspense, lazy } from 'react';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { HeroSection } from '../components/landing/HeroSection';
import { SubjectsMarquee } from '../components/landing/SubjectsMarquee';

const MeetSection = lazy(() =>
  import('../components/landing/MeetSection').then((m) => ({ default: m.MeetSection }))
);
const BentoGridSection = lazy(() =>
  import('../components/landing/BentoGridSection').then((m) => ({
    default: m.BentoGridSection,
  }))
);
const HowItWorksSection = lazy(() =>
  import('../components/landing/HowItWorksSection').then((m) => ({
    default: m.HowItWorksSection,
  }))
);
const WorksWithSection = lazy(() =>
  import('../components/landing/WorksWithSection').then((m) => ({
    default: m.WorksWithSection,
  }))
);
const RolesSection = lazy(() =>
  import('../components/landing/RolesSection').then((m) => ({ default: m.RolesSection }))
);
const AnnouncementsSection = lazy(() =>
  import('../components/landing/AnnouncementsSection').then((m) => ({
    default: m.AnnouncementsSection,
  }))
);
const AiCompanionSection = lazy(() =>
  import('../components/landing/AiCompanionSection').then((m) => ({
    default: m.AiCompanionSection,
  }))
);
const SecuritySection = lazy(() =>
  import('../components/landing/SecuritySection').then((m) => ({
    default: m.SecuritySection,
  }))
);
const FinalCtaFooter = lazy(() =>
  import('../components/landing/FinalCtaFooter').then((m) => ({
    default: m.FinalCtaFooter,
  }))
);

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F8F7FB] text-[#252532] flex flex-col">
      <LandingNavbar />
      <main className="flex-1">
        <HeroSection />
        <SubjectsMarquee />
        <Suspense fallback={null}>
          <MeetSection />
          <BentoGridSection />
          <HowItWorksSection />
          <WorksWithSection />
          <RolesSection />
          <AnnouncementsSection />
          <AiCompanionSection />
          <SecuritySection />
          <FinalCtaFooter />
        </Suspense>
      </main>
    </div>
  );
};
