import { useState } from 'react';
import { PasswordField, toast } from '../../components/ui/index.js';
import { changeStaffPassword } from '../../services/adminService.js';
import { ApiError } from '../../services/apiClient.js';
import { rules, validate } from '../../utils/validation.js';
import ActionDialog from '../components/ActionDialog.jsx';

const CHECKS = {
  currentPassword: [rules.required('your current password')],
  newPassword: [rules.newPassword()],
  confirm: [rules.required('the new password again'), rules.matches('newPassword', 'The new passwords don’t match. Type the same password twice.')],
};

/** Changes the signed-in person's own password. The server ends their other sessions. */
export default function PasswordDialog({ onClose }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  async function save() {
    const errors = Object.fromEntries(Object.entries(validate(CHECKS, form)).filter(([, message]) => message));
    if (Object.keys(errors).length) throw new ApiError(422, 'invalid', 'Check the highlighted fields.', errors);
    await changeStaffPassword(form);
    toast.success('Password changed', { message: 'Your other devices were signed out.' });
  }
  return (
    <ActionDialog open onClose={onClose} title="Change your password" confirmLabel="Change password" cancelLabel="Cancel" onConfirm={save}>
      {({ errors }) => {
        const field = name => ({ id: `staff-${name}`, value: form[name], error: errors[name], onChange: event => setForm({ ...form, [name]: event.target.value }) });
        return (
          <>
            <PasswordField label="Current password" autoComplete="current-password" {...field('currentPassword')} />
            <PasswordField label="New password" autoComplete="new-password" hint="At least 10 characters, with letters and numbers." {...field('newPassword')} />
            <PasswordField label="New password again" autoComplete="new-password" {...field('confirm')} />
          </>
        );
      }}
    </ActionDialog>
  );
}
