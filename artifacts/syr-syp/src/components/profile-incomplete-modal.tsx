import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'wouter';

interface ProfileIncompleteModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileIncompleteModal({ open, onClose }: ProfileIncompleteModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[200] bg-black/60 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 24 }}
            transition={{ type: 'spring', damping: 20, stiffness: 280 }}
            className="w-full max-w-sm bg-card rounded-2xl shadow-2xl overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="bg-gradient-to-br from-amber-500 to-amber-600 p-6 flex flex-col items-center">
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center mb-3">
                <UserCheck className="w-7 h-7 text-white" />
              </div>
              <h2 className="text-white font-bold text-lg text-center">أكمل ملفك الشخصي أولاً</h2>
              <p className="text-white/80 text-xs text-center mt-1">
                يجب إكمال ملفك الشخصي قبل إضافة تنبيهات الأسعار
              </p>
            </div>

            <div className="p-5 flex flex-col gap-3">
              <Link href="/app/complete-profile" onClick={onClose} className="w-full">
                <Button className="w-full gap-2 h-11" size="lg">
                  <UserCheck className="w-4 h-4" />
                  إكمال الملف الشخصي
                </Button>
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors mt-1 text-center"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
