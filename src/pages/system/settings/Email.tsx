import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Mail, RefreshCw, Send, TriangleAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export default function EmailSettings() {
  const [health, setHealth] = useState<any>(null);
  const [testEmail, setTestEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/system/email-health', { verify: 'true' });
      if (response.success) setHealth(response.data);
    } catch {
      toast.error('Unable to check Resend status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const sendTest = async () => {
    if (!testEmail) return toast.error('Enter a test email address');
    setSending(true);
    try {
      const response = await api.post('/system/email/test', { to: testEmail });
      if (response.data?.sent) {
        toast.success('Test email sent');
      } else {
        toast.error(response.data?.reason || 'Email delivery failed');
      }
      await refresh();
    } catch (error: any) {
      toast.error(error.message || 'Email delivery failed');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-3 text-white"><Mail className="h-6 w-6" /></div>
          <div><h1 className="text-2xl font-bold">Email Configuration</h1><p className="text-sm text-slate-500">TPD_CRM transactional email by Resend</p></div>
        </div>
        <Button variant="outline" onClick={refresh} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center justify-between">Resend Health <Badge variant={health?.connected ? 'default' : 'secondary'}>{health?.connected ? 'Connected' : 'Disconnected'}</Badge></CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Item label="Provider" value="Resend" />
          <Item label="Status" value={health?.verified ? 'Verified' : 'Not Verified'} />
          <Item label="Domain" value={health?.domain || 'Not configured'} />
          <Item label="Sender" value={health?.sender || 'Not configured'} />
          <Item label="API Key" value={health?.apiKeyPresent ? 'Present (server-side)' : 'Missing'} />
          <Item label="Last Email Sent" value={health?.lastEmailSent || 'Never'} />
          {!health?.connected && <div className="sm:col-span-2 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><TriangleAlert className="h-5 w-5" />{health?.reason || 'Email service not configured.'}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Send Test Email</CardTitle></CardHeader>
        <CardContent className="flex gap-3">
          <Input type="email" value={testEmail} onChange={event => setTestEmail(event.target.value)} placeholder="name@company.com" />
          <Button onClick={sendTest} disabled={sending}><Send className="mr-2 h-4 w-4" />{sending ? 'Sending…' : 'Send Test Email'}</Button>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-slate-500"><CheckCircle2 className="h-4 w-4" />Credentials are read only from server environment variables and are never exposed here.</div>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-slate-50 p-3"><div className="text-xs font-semibold uppercase text-slate-400">{label}</div><div className="mt-1 font-medium">{value}</div></div>;
}
