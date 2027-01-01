import React, { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Button, type ButtonProps } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { color as C } from '@/theme/tokens';
import type { Booking } from '@/lib/bookings';
import { notify } from '@/lib/dialog';
import { downloadInvoice } from '@/lib/invoice';
import { formatMoment } from '@/lib/slots';
import { paymentLine } from '@/store/booking';
import { useCatalog } from '@/store/catalog';

/** Downloads the invoice of a finished booking. */
export function InvoiceButton({ booking: b, title, ...rest }: { booking: Booking; title: string } & Omit<ButtonProps, 'onPress' | 'left' | 'disabled'>) {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    const { rules } = useCatalog.getState();
    try {
      await downloadInvoice({
        bookingId: b.code,
        date: formatMoment(b.history.completed!),
        customerName: b.contactName,
        address: b.address,
        lines: b.items.map((i) => ({ name: i.package ? `${i.name} (${i.package})` : i.name, qty: i.qty, amount: i.price * i.qty })),
        itemTotal: b.itemTotal,
        visitFee: b.visitFee,
        discount: b.discount + b.methodDiscount,
        tax: b.tax,
        gstPercent: b.gstPercent,
        company: { name: rules.companyName, address: rules.companyAddress, gstin: rules.companyGstin },
        total: b.total,
        paymentMode: paymentLine(b),
      });
    } catch (e) {
      console.log('[pdf] failed:', (e as Error).message);
      notify("Couldn't save the invoice", `${__DEV__ ? `${(e as Error).message}\n\n` : ''}Please try again, or reach us from Help & support.`);
    }
    setBusy(false);
  };

  return (
    <Button
      kind="secondary"
      {...rest}
      title={busy ? 'Preparing…' : title}
      disabled={busy}
      left={busy ? <ActivityIndicator size="small" color={C.brand} /> : <Icon name="download" size={17} color={C.ink} />}
      onPress={download}
    />
  );
}
