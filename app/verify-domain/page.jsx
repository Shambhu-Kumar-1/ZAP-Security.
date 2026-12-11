'use client';
import { useState, useEffect, useCallback } from 'react';
import { Container, Title, Text, TextInput, Button, Paper, Stack, Group, Badge, Alert, Code, CopyButton, Stepper, ThemeIcon, ActionIcon, Tooltip, Divider, Card, } from '@mantine/core';
import { IconShieldCheck, IconWorld, IconCheck, IconX, IconAlertTriangle, IconCopy, IconRefresh, IconArrowLeft, IconInfoCircle, } from '@tabler/icons-react';
import Link from 'next/link';
export default function OwnershipPage() {
    const [user, setUser] = useState(null);
    const [urlInput, setUrlInput] = useState('');
    const [verifications, setVerifications] = useState([]);
    const [activeRecord, setActiveRecord] = useState(null);
    const [loading, setLoading] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [error, setError] = useState('');
    const [verifyResult, setVerifyResult] = useState(null);
    const fetchVerifications = useCallback(async () => {
        try {
            const res = await fetch('/api/ownership/register');
            if (res.ok) {
                const data = await res.json();
                setVerifications(data.verifications || []);
            }
        }
        catch { }
    }, []);
    useEffect(() => {
        fetch('/api/auth/me')
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
            if (data?.user)
                setUser(data.user);
        })
            .catch(() => { });
        fetchVerifications();
    }, [fetchVerifications]);
    const handleRegister = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        setActiveRecord(null);
        setVerifyResult(null);
        try {
            const res = await fetch('/api/ownership/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: urlInput }),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.error || 'Failed to register domain');
            setActiveRecord(data.verification);
            await fetchVerifications();
            setUrlInput('');
        }
        catch (err) {
            setError(err.message);
        }
        finally {
            setLoading(false);
        }
    };
    const handleVerify = async (record) => {
        setVerifying(true);
        setVerifyResult(null);
        setError('');
        try {
            const res = await fetch('/api/ownership/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ verificationId: record.id }),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.error || 'Verification request failed');
            setVerifyResult({ verified: data.verified, reason: data.result?.reason });
            await fetchVerifications();
            // Refresh the active record
            const updatedList = await fetch('/api/ownership/register').then((r) => r.json());
            const updated = (updatedList.verifications || []).find((v) => v.id === record.id);
            if (updated)
                setActiveRecord(updated);
        }
        catch (err) {
            setError(err.message);
        }
        finally {
            setVerifying(false);
        }
    };
    const metaTagSnippet = (token, email) => `<!-- Paste these tags inside the <head> of your homepage -->
<meta name="zap-site-verification" content="${token}" />
<meta name="owner-email" content="${email}" />`;
    return (<Container size="md" py="xl">
      {/* Header */}
      <Group mb="xl">
        <ActionIcon component={Link} href="/dashboard" variant="subtle" color="gray" size="lg">
          <IconArrowLeft size={20}/>
        </ActionIcon>
        <div>
          <Title order={2}>Domain Ownership Verification</Title>
          <Text size="sm" c="dimmed">
            Prove you own a domain before ZAP can scan it
          </Text>
        </div>
      </Group>

      {/* How it works */}
      <Paper p="lg" radius="md" mb="xl" withBorder style={{ backgroundColor: '#0f172a', borderColor: '#1e3a5f' }}>
        <Group mb="sm">
          <IconInfoCircle size={20} color="#60a5fa"/>
          <Text fw={600} c="blue.3">How ownership verification works</Text>
        </Group>
        <Stepper active={-1} orientation="vertical" size="sm" color="violet">
          <Stepper.Step label="Register your domain" description="Enter your website URL below to generate a unique verification token."/>
          <Stepper.Step label="Embed the meta tags" description="Copy the generated HTML snippet and paste it inside the <head> of your homepage."/>
          <Stepper.Step label="Click Verify" description="Our system fetches your homepage, checks for the token, and optionally matches the owner-email against your account."/>
          <Stepper.Step label="Scan unlocked" description="Once verified, you can run unlimited ZAP scans against that domain."/>
        </Stepper>
      </Paper>

      {/* Register form */}
      <Paper p="xl" radius="md" mb="xl" withBorder style={{ backgroundColor: '#1e293b', borderColor: '#334155' }}>
        <Title order={4} mb="md">
          Register a Domain
        </Title>

        {error && (<Alert icon={<IconAlertTriangle size={16}/>} color="red" title="Error" mb="md">
            {error}
          </Alert>)}

        <form onSubmit={handleRegister}>
          <Group align="flex-end">
            <TextInput style={{ flex: 1 }} label="Website URL" placeholder="https://example.com" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} required/>
            <Button type="submit" color="violet" loading={loading} leftSection={<IconWorld size={18}/>}>
              Generate Token
            </Button>
          </Group>
        </form>
      </Paper>

      {/* Active / just-generated record instructions */}
      {activeRecord && (<Paper p="xl" radius="md" mb="xl" withBorder style={{ backgroundColor: '#1e293b', borderColor: '#8b5cf6' }}>
          <Group justify="space-between" mb="sm">
            <Group>
              <IconShieldCheck size={24} color="#8b5cf6"/>
              <div>
                <Text fw={700}>{activeRecord.domain}</Text>
                <Badge color={activeRecord.verified ? 'green' : 'yellow'} size="sm">
                  {activeRecord.verified ? 'Verified ✓' : 'Pending verification'}
                </Badge>
              </div>
            </Group>
          </Group>

          <Divider my="sm"/>

          {/* Meta tag snippet */}
          <Text size="sm" fw={600} mb={6}>
            Step 1 — Add these tags inside the <Code>&lt;head&gt;</Code> of your homepage:
          </Text>

          <Paper p="sm" radius="sm" withBorder style={{ backgroundColor: '#0f172a', position: 'relative' }}>
            <Code block style={{ fontSize: '0.78rem', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
              {`<meta name="zap-site-verification" content="${activeRecord.token}" />\n<meta name="owner-email" content="${user?.email || 'your-email@example.com'}" />`}
            </Code>
            <CopyButton value={`<meta name="zap-site-verification" content="${activeRecord.token}" />\n<meta name="owner-email" content="${user?.email || 'your-email@example.com'}" />`} timeout={2000}>
              {({ copied, copy }) => (<Tooltip label={copied ? 'Copied!' : 'Copy snippet'}>
                  <ActionIcon color={copied ? 'teal' : 'gray'} variant="subtle" onClick={copy} style={{ position: 'absolute', top: 8, right: 8 }}>
                    {copied ? <IconCheck size={16}/> : <IconCopy size={16}/>}
                  </ActionIcon>
                </Tooltip>)}
            </CopyButton>
          </Paper>

          <Alert icon={<IconInfoCircle size={14}/>} color="blue" mt="sm" variant="light">
            Your account email (<strong>{user?.email || 'your account email'}</strong>) is auto-populated above into the <Code>owner-email</Code> tag.
            Both meta tags must be placed inside the <Code>&lt;head&gt;</Code> of your website homepage.
          </Alert>

          <Text size="sm" fw={600} mt="md" mb={6}>
            Step 2 — After publishing the tags, click Verify:
          </Text>

          <Group>
            <Button color="green" loading={verifying} leftSection={<IconShieldCheck size={18}/>} onClick={() => handleVerify(activeRecord)}>
              Verify Ownership Now
            </Button>
          </Group>

          {verifyResult && (<Alert icon={verifyResult.verified ? <IconCheck size={16}/> : <IconX size={16}/>} color={verifyResult.verified ? 'green' : 'red'} title={verifyResult.verified ? 'Domain Verified!' : 'Verification Failed'} mt="md">
              {verifyResult.verified
                    ? 'Ownership confirmed. You can now run security scans on this domain.'
                    : verifyResult.reason || 'Verification failed. Check that the meta tags are correctly placed.'}
            </Alert>)}
        </Paper>)}

      {/* All verified/pending domains list */}
      {verifications.length > 0 && (<Paper p="xl" radius="md" withBorder style={{ backgroundColor: '#1e293b', borderColor: '#334155' }}>
          <Group justify="space-between" mb="md">
            <Title order={4}>Your Registered Domains</Title>
            <ActionIcon variant="subtle" color="gray" onClick={fetchVerifications}>
              <IconRefresh size={18}/>
            </ActionIcon>
          </Group>

          <Stack>
            {verifications.map((v) => (<Card key={v.id} padding="md" radius="sm" withBorder style={{
                    backgroundColor: '#0f172a',
                    borderColor: v.verified ? '#166534' : '#334155',
                    cursor: 'pointer',
                }} onClick={() => setActiveRecord(v)}>
                <Group justify="space-between">
                  <Group>
                    <ThemeIcon color={v.verified ? 'green' : 'yellow'} variant="light" size="md" radius="xl">
                      {v.verified ? <IconCheck size={14}/> : <IconWorld size={14}/>}
                    </ThemeIcon>
                    <div>
                      <Text fw={600} size="sm">{v.domain}</Text>
                      <Text size="xs" c="dimmed">
                        Registered {new Date(v.createdAt).toLocaleDateString()}
                        {v.lastCheckedAt && ` · Last checked ${new Date(v.lastCheckedAt).toLocaleString()}`}
                      </Text>
                    </div>
                  </Group>
                  <Group>
                    <Badge color={v.verified ? 'green' : 'yellow'} variant="filled" size="sm">
                      {v.verified ? 'Verified' : 'Pending'}
                    </Badge>
                    {!v.verified && (<Button size="xs" color="violet" variant="light" loading={verifying} onClick={(e) => {
                        e.stopPropagation();
                        setActiveRecord(v);
                        handleVerify(v);
                    }}>
                        Verify
                      </Button>)}
                  </Group>
                </Group>

                {/* Show last failure reason */}
                {!v.verified && v.lastVerificationResult?.reason && (<Alert icon={<IconAlertTriangle size={14}/>} color="orange" variant="light" mt="sm" p="xs">
                    <Text size="xs">{v.lastVerificationResult.reason}</Text>
                  </Alert>)}
              </Card>))}
          </Stack>
        </Paper>)}
    </Container>);
}
