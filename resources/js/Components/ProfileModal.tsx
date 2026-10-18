import React, { useRef, useState } from 'react';
import { useForm, usePage, router } from '@inertiajs/react';
import { PageProps } from '@/types';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import {
    UserCircle,
    KeyRound,
    Shield,
    CheckCircle2,
    Lock,
    Mail,
    User,
    Sparkles,
    Check,
    Camera,
    Upload,
    Trash2,
    Loader2,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface ProfileModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ProfileModal({ open, onOpenChange }: ProfileModalProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [activeTab, setActiveTab] = useState<'info' | 'password'>('info');

    // Profile Avatar States
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const [avatarUploading, setAvatarUploading] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [avatarError, setAvatarError] = useState<string | null>(null);
    const [avatarSuccess, setAvatarSuccess] = useState<string | null>(null);

    // Profile Info Form
    const profileForm = useForm({
        name: user?.name || '',
        email: user?.email || '',
    });

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            setAvatarError('Profile picture must be less than 5MB.');
            return;
        }

        setAvatarError(null);
        setAvatarSuccess(null);
        setAvatarUploading(true);

        const formData = new FormData();
        formData.append('avatar', file);

        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch(route('profile.avatar.upload'), {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
                body: formData,
            });

            const data = await res.json();
            if (res.ok && data.success) {
                setAvatarPreview(data.avatar);
                setAvatarSuccess('Profile photo updated successfully!');
                router.reload({ only: ['auth'] });
                confetti({
                    particleCount: 20,
                    spread: 40,
                    origin: { y: 0.6 },
                });
            } else {
                setAvatarError(data.message || data.error || 'Failed to upload photo.');
            }
        } catch {
            setAvatarError('Network error uploading profile photo.');
        } finally {
            setAvatarUploading(false);
            if (avatarInputRef.current) {
                avatarInputRef.current.value = '';
            }
        }
    };

    const handleRemoveAvatar = async () => {
        setAvatarError(null);
        setAvatarSuccess(null);
        setAvatarUploading(true);

        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch(route('profile.avatar.remove'), {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
            });

            const data = await res.json();
            if (res.ok && data.success) {
                setAvatarPreview(null);
                setAvatarSuccess('Profile photo removed.');
                router.reload({ only: ['auth'] });
            } else {
                setAvatarError(data.message || 'Failed to remove photo.');
            }
        } catch {
            setAvatarError('Network error removing profile photo.');
        } finally {
            setAvatarUploading(false);
        }
    };

    // Password Update Form
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const getInitials = (name?: string) => {
        if (!name) return 'HS';
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    };

    const handleUpdateProfile = (e: React.FormEvent) => {
        e.preventDefault();
        setAvatarError(null);
        setAvatarSuccess(null);
        profileForm.patch(route('profile.update'), {
            preserveScroll: true,
            onSuccess: () => {
                setAvatarSuccess('Profile information updated successfully!');
                confetti({
                    particleCount: 25,
                    spread: 50,
                    origin: { y: 0.6 },
                });
                router.reload({ only: ['auth'] });
            },
            onError: (errors) => {
                const firstErr = Object.values(errors)[0];
                if (firstErr) {
                    setAvatarError(String(firstErr));
                }
            },
        });
    };

    const handleUpdatePassword = (e: React.FormEvent) => {
        e.preventDefault();
        passwordForm.put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
                confetti({
                    particleCount: 25,
                    spread: 50,
                    origin: { y: 0.6 },
                });
            },
            onError: (errors) => {
                if (errors.password) {
                    passwordForm.reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                }
                if (errors.current_password) {
                    passwordForm.reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto w-[96vw] sm:w-full p-4 sm:p-6 rounded-2xl">
                <DialogHeader className="text-left space-y-3 pb-2 border-b border-border/60">
                    <div className="flex items-center gap-3">
                        <Avatar className="h-12 w-12 ring-2 ring-[#22396F]/40 shrink-0 shadow-sm rounded-full overflow-hidden">
                            <AvatarImage
                                src={avatarPreview || user?.avatar || undefined}
                                alt={user?.name}
                                className="object-cover h-full w-full"
                            />
                            <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] font-bold text-sm">
                                {getInitials(user?.name)}
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                            <DialogTitle className="text-base sm:text-lg font-black truncate leading-tight flex items-center gap-2">
                                <span>{user?.name}</span>
                                <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                        user?.role === 'admin'
                                            ? 'bg-[#B91C1C]/15 text-[#B91C1C] dark:text-red-400 border border-[#B91C1C]/25'
                                            : 'bg-[#EA580C]/15 text-[#EA580C] dark:text-orange-400 border border-[#EA580C]/25'
                                    }`}
                                >
                                    <Shield className="h-2.5 w-2.5" />
                                    {user?.role === 'admin' ? 'Administrator' : 'Staff Specialist'}
                                </span>
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground truncate mt-0.5">
                                {user?.email}
                            </DialogDescription>
                        </div>
                    </div>

                    {/* Modal Tab Switcher */}
                    <div className="flex items-center gap-1.5 p-1 rounded-xl bg-accent/40 border border-border/60 text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('info')}
                            className={`flex items-center justify-center gap-1.5 flex-1 py-1.5 rounded-lg font-bold transition-all ${
                                activeTab === 'info'
                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/60'
                            }`}
                        >
                            <UserCircle className="h-3.5 w-3.5" />
                            <span>Profile Info</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('password')}
                            className={`flex items-center justify-center gap-1.5 flex-1 py-1.5 rounded-lg font-bold transition-all ${
                                activeTab === 'password'
                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/60'
                            }`}
                        >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Change Password</span>
                        </button>
                    </div>
                </DialogHeader>

                {/* TAB 1: Profile Information */}
                {activeTab === 'info' && (
                    <form onSubmit={handleUpdateProfile} className="space-y-4 pt-3 text-xs">
                        {/* Hidden Avatar File Input */}
                        <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                            className="hidden"
                            onChange={handleAvatarChange}
                        />

                        {/* Profile Photo Management Card */}
                        <div className="p-3.5 sm:p-4 rounded-2xl bg-card border border-border/80 shadow-2xs flex flex-col sm:flex-row items-center gap-4">
                            <div className="relative group shrink-0 h-20 w-20 rounded-full overflow-hidden">
                                <Avatar className="h-20 w-20 ring-2 ring-[#22396F]/40 shadow-sm rounded-full overflow-hidden">
                                    <AvatarImage
                                        src={avatarPreview || user?.avatar || undefined}
                                        alt={user?.name}
                                        className="object-cover h-full w-full"
                                    />
                                    <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] font-black text-xl">
                                        {getInitials(user?.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <button
                                    type="button"
                                    onClick={() => avatarInputRef.current?.click()}
                                    disabled={avatarUploading}
                                    className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                                    title="Upload photo"
                                >
                                    <Camera className="h-6 w-6 text-[#FCF1D0]" />
                                </button>
                            </div>

                            <div className="flex-1 text-center sm:text-left space-y-1.5 min-w-0">
                                <p className="text-xs font-bold text-foreground">
                                    Profile Picture
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                    Upload a photo for your team to identify you in chat and job tickets. (Max 5MB)
                                </p>
                                <div className="flex items-center justify-center sm:justify-start gap-2 pt-1 flex-wrap">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={avatarUploading}
                                        onClick={() => avatarInputRef.current?.click()}
                                        className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 border-border hover:bg-accent"
                                    >
                                        {avatarUploading ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                            <Upload className="h-3.5 w-3.5" />
                                        )}
                                        <span>{user?.avatar || avatarPreview ? 'Change Photo' : 'Upload Photo'}</span>
                                    </Button>

                                    {(user?.avatar || avatarPreview) && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            disabled={avatarUploading}
                                            onClick={handleRemoveAvatar}
                                            className="h-8 px-2.5 rounded-xl text-xs text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            <span>Remove</span>
                                        </Button>
                                    )}
                                </div>

                                {avatarError && (
                                    <p className="text-[11px] text-destructive font-semibold pt-1">{avatarError}</p>
                                )}
                                {avatarSuccess && (
                                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold pt-1 flex items-center gap-1 justify-center sm:justify-start">
                                        <Check className="h-3 w-3" />
                                        <span>{avatarSuccess}</span>
                                    </p>
                                )}
                            </div>
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="prof_name" className="text-xs font-semibold flex items-center gap-1.5">
                                <User className="h-3.5 w-3.5 text-primary" />
                                <span>Full Name *</span>
                            </Label>
                            <Input
                                id="prof_name"
                                value={profileForm.data.name}
                                onChange={(e) => profileForm.setData('name', e.target.value)}
                                className="h-10 text-xs sm:text-sm rounded-xl font-medium"
                                required
                            />
                            {profileForm.errors.name && (
                                <p className="text-xs text-destructive">{profileForm.errors.name}</p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="prof_email" className="text-xs font-semibold flex items-center gap-1.5">
                                <Mail className="h-3.5 w-3.5 text-primary" />
                                <span>Email Address *</span>
                            </Label>
                            <Input
                                id="prof_email"
                                type="email"
                                value={profileForm.data.email}
                                onChange={(e) => profileForm.setData('email', e.target.value)}
                                className="h-10 text-xs sm:text-sm rounded-xl font-medium"
                                required
                            />
                            {profileForm.errors.email && (
                                <p className="text-xs text-destructive">{profileForm.errors.email}</p>
                            )}
                        </div>

                        <div className="p-3 rounded-xl bg-accent/20 border border-border/60 text-[11px] text-muted-foreground flex items-center gap-2">
                            <Shield className="h-4 w-4 text-primary shrink-0" />
                            <span>Your account role is <strong>{user?.role === 'admin' ? 'Administrator' : 'Staff Specialist'}</strong>. Role alterations can only be modified by system administrators.</span>
                        </div>

                        {profileForm.recentlySuccessful && (
                            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Profile details saved successfully.</span>
                            </div>
                        )}

                        <div className="pt-2 flex items-center justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                                className="text-xs"
                            >
                                Close
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={profileForm.processing}
                                className="text-xs font-bold gap-1.5"
                            >
                                {profileForm.processing ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Saving Changes...</span>
                                    </>
                                ) : (
                                    <>
                                        <Check className="h-3.5 w-3.5" />
                                        <span>Save Changes</span>
                                    </>
                                )}
                            </Button>
                        </div>
                    </form>
                )}

                {/* TAB 2: Change Password */}
                {activeTab === 'password' && (
                    <form onSubmit={handleUpdatePassword} className="space-y-4 pt-3 text-xs">
                        <div className="space-y-1">
                            <Label htmlFor="current_password" className="text-xs font-semibold flex items-center gap-1.5">
                                <Lock className="h-3.5 w-3.5 text-primary" />
                                <span>Current Password *</span>
                            </Label>
                            <Input
                                id="current_password"
                                ref={currentPasswordInput}
                                type="password"
                                value={passwordForm.data.current_password}
                                onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                className="h-10 text-xs sm:text-sm rounded-xl font-medium"
                                autoComplete="current-password"
                                required
                            />
                            {passwordForm.errors.current_password && (
                                <p className="text-xs text-destructive">{passwordForm.errors.current_password}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="new_password" className="text-xs font-semibold flex items-center gap-1.5">
                                    <KeyRound className="h-3.5 w-3.5 text-primary" />
                                    <span>New Password *</span>
                                </Label>
                                <Input
                                    id="new_password"
                                    ref={passwordInput}
                                    type="password"
                                    value={passwordForm.data.password}
                                    onChange={(e) => passwordForm.setData('password', e.target.value)}
                                    className="h-10 text-xs sm:text-sm rounded-xl font-medium"
                                    autoComplete="new-password"
                                    required
                                />
                                {passwordForm.errors.password && (
                                    <p className="text-xs text-destructive">{passwordForm.errors.password}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="password_confirmation" className="text-xs font-semibold flex items-center gap-1.5">
                                    <KeyRound className="h-3.5 w-3.5 text-primary" />
                                    <span>Confirm Password *</span>
                                </Label>
                                <Input
                                    id="password_confirmation"
                                    type="password"
                                    value={passwordForm.data.password_confirmation}
                                    onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                    className="h-10 text-xs sm:text-sm rounded-xl font-medium"
                                    autoComplete="new-password"
                                    required
                                />
                                {passwordForm.errors.password_confirmation && (
                                    <p className="text-xs text-destructive">{passwordForm.errors.password_confirmation}</p>
                                )}
                            </div>
                        </div>

                        {passwordForm.recentlySuccessful && (
                            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Password updated successfully.</span>
                            </div>
                        )}

                        <div className="pt-2 flex items-center justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                                className="text-xs"
                            >
                                Close
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={passwordForm.processing}
                                className="text-xs font-bold gap-1.5"
                            >
                                {passwordForm.processing ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Updating Password...</span>
                                    </>
                                ) : (
                                    <>
                                        <Lock className="h-3.5 w-3.5" />
                                        <span>Update Password</span>
                                    </>
                                )}
                            </Button>
                        </div>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
