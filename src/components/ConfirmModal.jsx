import React from 'react';
import AlertModal from './AlertModal';

const ConfirmModal = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  type = 'warning', 
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel'
}) => {
  return (
    <AlertModal
      show={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title={title}
      message={message}
      type={type}
      confirmText={confirmLabel}
      cancelText={cancelLabel}
      showCancel={!!cancelLabel}
    />
  );
};

export default ConfirmModal;
