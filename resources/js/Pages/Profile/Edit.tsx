import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import { Head } from '@inertiajs/react';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';
import { UserCircle, Shield } from 'lucide-react';

export default function Edit({
    mustVerifyEmail,
    status,
}: PageProps<{ mustVerifyEmail: boolean; status?: string }>) {
    return (
        <AppLayout
            header={
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
                            <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                <UserCircle className="h-5 w-5 sm:h-6 sm:w-6" />
                            </span>
                            Account Profile
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                            Manage your personal credentials, contact details, and security settings.
                        </p>
                    </div>
                </div>
            }
        >
            <Head title="Profile" />

            <div className="max-w-4xl space-y-6">
                <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-7 shadow-sm backdrop-blur-sm">
                    <UpdateProfileInformationForm
                        mustVerifyEmail={mustVerifyEmail}
                        status={status}
                        className="max-w-xl"
                    />
                </div>

                <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-7 shadow-sm backdrop-blur-sm">
                    <UpdatePasswordForm className="max-w-xl" />
                </div>

                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:p-7 shadow-sm">
                    <DeleteUserForm className="max-w-xl" />
                </div>
            </div>
        </AppLayout>
    );
}
