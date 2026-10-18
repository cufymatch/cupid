'use client';

import { AnimatePresence, motion } from 'framer-motion';

// User's background photos from Cup/photos folder
const QUESTION_BACKGROUNDS = [
  '/photos/back1_opt.jpg', // Step 0: Account
  '/photos/back2_opt.jpg', // Step 1: Name
  '/photos/back3_opt.jpg', // Step 2: Age
  '/photos/back4_opt.jpg', // Step 3: Gender & Interested In
  '/photos/back5_opt.jpg', // Step 4: City
  '/photos/back6_opt.jpg', // Step 5: Bio
  '/photos/back1_opt.jpg', // Step 6: Vitals
  '/photos/back2_opt.jpg', // Step 7: Work & Study
  '/photos/back3_opt.jpg', // Step 8: Instagram
  '/photos/back4_opt.jpg', // Step 9: Looking For
  '/photos/back5_opt.jpg', // Step 10: Lifestyle
  '/photos/back6_opt.jpg', // Step 11: Interests
  '/photos/back1_opt.jpg', // Step 12: Prompts
  '/photos/back2_opt.jpg', // Step 13: Photos
  '/photos/back3_opt.jpg', // Step 14: Preview
];

interface QuestionPhotoBackgroundProps {
  currentStep: number;
}

export default function QuestionPhotoBackground({ currentStep }: QuestionPhotoBackgroundProps) {
  const currentPhoto = QUESTION_BACKGROUNDS[currentStep % QUESTION_BACKGROUNDS.length] || QUESTION_BACKGROUNDS[0];

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden pointer-events-none z-0">
      {/* 1. Base Warm Linen Background */}
      <div className="absolute inset-0 bg-[#FCFBF7]" />

      {/* 2. Soft Ambient Warm Glow */}
      <div className="absolute -top-32 -right-32 w-[600px] h-[600px] bg-gradient-to-bl from-[#FF6A39]/18 via-[#FFB88C]/10 to-transparent blur-3xl" />
      <div className="absolute -bottom-32 -left-32 w-[600px] h-[600px] bg-gradient-to-tr from-[#581C3F]/14 via-[#FF5A26]/8 to-transparent blur-3xl" />

      {/* 3. The User's Uploaded Background Photo with Smooth Crossfade & Ken Burns Scale */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentPhoto}
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 0.35, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 w-full h-full"
        >
          <img
            src={currentPhoto}
            alt=""
            className="w-full h-full object-cover object-center filter saturate-[1.12] contrast-[1.05]"
          />
        </motion.div>
      </AnimatePresence>

      {/* 4. Elegant Soft Frosted Overlay ("halka sa fade kardena") for pristine text readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FCFBF7]/75 via-[#FCFBF7]/55 to-[#FCFBF7]/85 backdrop-blur-[1.5px]" />
    </div>
  );
}
