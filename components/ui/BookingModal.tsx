'use client';

import { useModal } from '@/contexts/ModalContext';
import { useLanguage } from '@/hooks/useLanguage';
import BookingFormContent from './BookingFormContent';
import Modal from './Modal';

export default function BookingModal() {
  const { bookingOpen, bookingTopic, closeBooking } = useModal();
  const { t } = useLanguage();
  return (
    <Modal
      open={bookingOpen}
      onClose={closeBooking}
      size="lg"
      eyebrow={t('booking.eyebrow')}
      title={t('booking.title')}
      subtitle={t('booking.subtitle')}
    >
      <BookingFormContent defaultTopic={bookingTopic || undefined} onSuccess={closeBooking} />
    </Modal>
  );
}
