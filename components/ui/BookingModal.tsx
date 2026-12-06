'use client';

import { useState } from 'react';
import { useModal } from '@/contexts/ModalContext';
import { useLanguage } from '@/hooks/useLanguage';
import BookingFormContent from './BookingFormContent';
import Modal from './Modal';

export default function BookingModal() {
  const { bookingOpen, bookingTopic, closeBooking } = useModal();
  const { t } = useLanguage();
  // After a request the thank-you stays in the window until it is closed
  // (R2, 2026-12-05): the window used to close at once, so nobody saw it.
  // The line under the title asks for a contact, so it goes once one is sent.
  const [sent, setSent] = useState(false);
  const [openedFor, setOpenedFor] = useState(bookingOpen);
  if (bookingOpen !== openedFor) {
    setOpenedFor(bookingOpen); // set while rendering: React's pattern for state that follows a prop
    if (bookingOpen) setSent(false);
  }
  return (
    <Modal
      open={bookingOpen}
      onClose={closeBooking}
      size="lg"
      eyebrow={t('booking.eyebrow')}
      title={t('booking.title')}
      subtitle={sent ? undefined : t('booking.subtitle')}
    >
      <BookingFormContent defaultTopic={bookingTopic || undefined} onSent={() => setSent(true)} onDone={closeBooking} />
    </Modal>
  );
}
