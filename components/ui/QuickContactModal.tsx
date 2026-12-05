'use client';

import { useModal } from '@/contexts/ModalContext';
import { useLanguage } from '@/hooks/useLanguage';
import Modal from './Modal';
import QuickContactLinks from './QuickContactLinks';

export default function QuickContactModal() {
  const { quickContactOpen, closeQuickContact } = useModal();
  const { t } = useLanguage();
  return (
    <Modal open={quickContactOpen} onClose={closeQuickContact} title={t('quick.title')} subtitle={t('quick.subtitle')}>
      <QuickContactLinks showTitle={false} />
    </Modal>
  );
}
