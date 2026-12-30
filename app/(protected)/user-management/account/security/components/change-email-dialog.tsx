'use client';

import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { LoaderCircleIcon } from 'lucide-react';
import {
  AccountEmailSchema,
  AccountEmailSchemaType,
} from '../../forms/account-email-schema';

const ChangeEmailDialog = ({
  open,
  closeDialog,
  currentEmail,
}: {
  open: boolean;
  closeDialog: () => void;
  currentEmail?: string;
}) => {
  const queryClient = useQueryClient();
  const { update: updateSession } = useSession();

  const form = useForm<AccountEmailSchemaType>({
    resolver: zodResolver(AccountEmailSchema),
    defaultValues: {
      email: '',
    },
    mode: 'onSubmit',
  });

  useEffect(() => {
    if (open) {
      form.reset({ email: '' });
    }
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: async (values: AccountEmailSchemaType) => {
      const response = await apiFetch(
        '/api/user-management/account/change-email',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Gagal mengubah email.');
      }

      return response.json();
    },
    onSuccess: async () => {
      toast.success('Email berhasil diperbarui', { position: 'top-center' });
      await queryClient.invalidateQueries({ queryKey: ['account-profile'] });
      await updateSession();
      closeDialog();
    },
    onError: (error: Error) => {
      toast.error(error.message, { position: 'top-center' });
    },
  });

  const isProcessing = mutation.status === 'pending';

  const handleSubmit = (values: AccountEmailSchemaType) => {
    mutation.mutate(values);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) closeDialog(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Ubah Email</DialogTitle>
          <DialogDescription>
            {currentEmail
              ? `Masukkan alamat email baru untuk menggantikan ${currentEmail}. Email ini akan digunakan untuk login berikutnya.`
              : 'Masukkan alamat email baru yang akan digunakan untuk login ke SIPATEL.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6"
          >
            {mutation.status === 'error' && (
              <Alert variant="destructive">
                <AlertDescription>{mutation.error.message}</AlertDescription>
              </Alert>
            )}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email Baru</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="contoh@p2tel.or.id"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={!form.formState.isDirty || isProcessing}
              >
                {isProcessing && <LoaderCircleIcon className="animate-spin" />}
                Simpan Email
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default ChangeEmailDialog;
