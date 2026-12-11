'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Container, Title, Text, TextInput, Button, Paper, Stack, Group, Progress, Badge, Table, Alert, Card, Grid, ActionIcon, Accordion, Tooltip, Menu, Modal, Box, Divider, ThemeIcon, Code, CopyButton, Loader, } from '@mantine/core';
import { IconShieldCheck, IconRadar, IconLogout, IconFileDownload, IconAlertTriangle, IconCheck, IconRefresh, IconFileSpreadsheet, IconCode, IconFileText, IconEye, IconBug, IconTrash, IconHome, IconWorld, IconCopy, IconX, IconLock, IconLockOpen, } from '@tabler/icons-react';
export default function DashboardPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [urlInput, setUrlInput] = useState('');
    const [activeScan, setActiveScan] = useState(null);
    const [scanHistory, setScanHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [ownerStep, setOwnerStep] = useState('idle');
    const [ownerVerifId, setOwnerVerifId] = useState(null);
    const [ownerToken, setOwnerToken] = useState(null);
    const [ownerDomain, setOwnerDomain] = useState(null);
    const [ownerError, setOwnerError] = useState(null);
    const [ownerVerifying, setOwnerVerifying] = useState(false);
    // ─────────────────────────────────────────────────────────────────────────
    // Inspect Modal State
    const [inspectedScan, setInspectedScan] = useState(null);
    const [inspectModalOpened, setInspectModalOpened] = useState(false);
    const [inspectLoading, setInspectLoading] = useState(false);
    // Fetch session & history
    const loadUserDataAndHistory = useCallback(async () => {
        try {
            const meRes = await fetch('/api/auth/me');
            if (!meRes.ok) {
                router.push('/login');
                return;
            }
            const meData = await meRes.json();
            setUser(meData.user);
            const historyRes = await fetch('/api/scan/history');
            if (historyRes.ok) {
                const historyData = await historyRes.json();
                setScanHistory(historyData.scans || []);
            }
        }
        catch (err) {
            console.error('Error loading dashboard data:', err);
        }
    }, [router]);
    useEffect(() => {
        loadUserDataAndHistory();
    }, [loadUserDataAndHistory]);
    // Poll active scan status every 3 seconds
    useEffect(() => {
        if (!activeScan || activeScan.status === 'completed' || activeScan.status === 'failed') {
            return;
        }
        const interval = setInterval(async () => {
            try {
                const res = await fetch(`/api/scan/status?uuid=${activeScan.uuid}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.scan) {
                        setActiveScan(data.scan);
                        if (data.scan.status === 'completed') {
                            loadUserDataAndHistory();
                        }
                    }
                }
            }
            catch (err) {
                console.error('Error polling scan status:', err);
            }
        }, 3000);
        return () => clearInterval(interval);
    }, [activeScan, loadUserDataAndHistory]);
    // ── Step 1: User submits URL → check ownership first ───────────────────
    const handleCheckOwnership = async (e) => {
        e.preventDefault();
        setError('');
        setOwnerError(null);
        if (!urlInput.trim())
            return;
        setOwnerStep('checking');
        try {
            // Register (or retrieve existing) verification record for this domain
            const res = await fetch('/api/ownership/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: urlInput }),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.error || 'Failed to register domain');
            const v = data.verification;
            setOwnerVerifId(v.id);
            setOwnerToken(v.token);
            setOwnerDomain(v.domain);
            // If already verified — skip straight to scan-ready
            if (v.verified) {
                setOwnerStep('verified');
            }
            else {
                setOwnerStep('token_pending');
            }
        }
        catch (err) {
            setOwnerError(err.message);
            setOwnerStep('idle');
        }
    };
    // ── Step 2: User clicks "Verify Ownership" ───────────────────────────────
    const handleVerifyOwnership = async () => {
        if (!ownerVerifId)
            return;
        setOwnerVerifying(true);
        setOwnerError(null);
        try {
            const res = await fetch('/api/ownership/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ verificationId: ownerVerifId }),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.error || 'Verification failed');
            if (data.verified) {
                setOwnerStep('verified');
            }
            else {
                setOwnerError(data.result?.reason || 'Token not found on the website yet.');
            }
        }
        catch (err) {
            setOwnerError(err.message);
        }
        finally {
            setOwnerVerifying(false);
        }
    };
    // ── Step 3: Ownership confirmed — launch the actual ZAP scan ────────────
    const handleStartScan = async () => {
        setError('');
        setLoading(true);
        try {
            const res = await fetch('/api/scan/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: urlInput }),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.error || 'Failed to start scan');
            setActiveScan(data.scan);
            // Reset ownership stepper for next scan
            setUrlInput('');
            setOwnerStep('idle');
            setOwnerVerifId(null);
            setOwnerToken(null);
            setOwnerDomain(null);
        }
        catch (err) {
            setError(err.message || 'An error occurred while starting the scan');
        }
        finally {
            setLoading(false);
        }
    };
    // Reset stepper when URL changes
    const handleUrlChange = (val) => {
        setUrlInput(val);
        if (ownerStep !== 'idle') {
            setOwnerStep('idle');
            setOwnerVerifId(null);
            setOwnerToken(null);
            setOwnerDomain(null);
            setOwnerError(null);
        }
    };
    // Inspect scan details handler
    const handleInspectScan = async (scan) => {
        setInspectedScan(scan);
        setInspectModalOpened(true);
        setInspectLoading(true);
        try {
            const res = await fetch(`/api/scan/status?uuid=${scan.uuid}`);
            if (res.ok) {
                const data = await res.json();
                if (data.scan) {
                    setInspectedScan(data.scan);
                }
            }
        }
        catch (err) {
            console.error('Error fetching inspect details:', err);
        }
        finally {
            setInspectLoading(false);
        }
    };
    // Delete single scan
    const handleDeleteScan = async (uuid) => {
        try {
            const res = await fetch(`/api/scan/delete?uuid=${uuid}`, { method: 'DELETE' });
            if (res.ok) {
                setScanHistory((prev) => prev.filter((s) => s.uuid !== uuid));
                if (activeScan?.uuid === uuid)
                    setActiveScan(null);
                if (inspectedScan?.uuid === uuid)
                    setInspectModalOpened(false);
            }
        }
        catch (err) {
            console.error('Error deleting scan:', err);
        }
    };
    // Clear all scan history
    const handleClearAllHistory = async () => {
        if (!confirm('Are you sure you want to delete all scan history?'))
            return;
        try {
            const res = await fetch('/api/scan/delete?all=true', { method: 'DELETE' });
            if (res.ok) {
                setScanHistory([]);
                setActiveScan(null);
                setInspectModalOpened(false);
            }
        }
        catch (err) {
            console.error('Error clearing history:', err);
        }
    };
    // Logout handler
    const handleLogout = async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.push('/login');
        router.refresh();
    };
    const getRiskBadgeColor = (risk) => {
        const r = (risk || '').toLowerCase();
        if (r.includes('high'))
            return 'red';
        if (r.includes('medium'))
            return 'orange';
        if (r.includes('low'))
            return 'yellow';
        return 'blue';
    };
    return (<Container size="xl" py="lg">
      {/* Dashboard Top Header */}
      <Group justify="space-between" mb="xl">
        <Group>
          <ThemeIcon size="lg" radius="md" color="violet">
            <IconShieldCheck size={24}/>
          </ThemeIcon>
          <div>
            <Title order={3}>OWASP ZAP Security Dashboard</Title>
            <Text size="xs" c="dimmed">
              Welcome back, {user?.name || user?.email || 'User'} ({user?.role || 'user'})
            </Text>
          </div>
        </Group>

        <Group gap="sm">
          <Button component={Link} href="/verify-domain" variant="light" color="teal" leftSection={<IconShieldCheck size={16}/>}>
            Verify Domain
          </Button>
          <Button component={Link} href="/" variant="light" color="violet" leftSection={<IconHome size={16}/>}>
            Home
          </Button>
          <Button variant="outline" color="gray" leftSection={<IconLogout size={16}/>} onClick={handleLogout}>
            Sign Out
          </Button>
        </Group>
      </Group>

      {/* ── Inline Scan + Ownership Verification Card ─────────────────── */}
      <Paper p="xl" radius="md" mb="xl" withBorder style={{ backgroundColor: '#1e293b', borderColor: '#334155' }}>
        <Group mb="md">
          <ThemeIcon size="md" radius="xl" color={ownerStep === 'verified' ? 'green' : ownerStep === 'token_pending' ? 'orange' : 'violet'} variant="light">
            {ownerStep === 'verified' ? <IconLockOpen size={16}/> : <IconLock size={16}/>}
          </ThemeIcon>
          <div>
            <Title order={4}>Launch Security Scan</Title>
            <Text size="xs" c="dimmed">
              Ownership of the target domain must be verified before scanning
            </Text>
          </div>
        </Group>

        {error && (<Alert icon={<IconAlertTriangle size={16}/>} color="red" mb="md" title="Scan Error" withCloseButton onClose={() => setError('')}>
            {error}
          </Alert>)}

        {/* URL input — always visible */}
        <form onSubmit={handleCheckOwnership}>
          <Group align="flex-end" mb="md">
            <TextInput style={{ flex: 1 }} label="Target Website URL" placeholder="https://example.com" value={urlInput} onChange={(e) => handleUrlChange(e.target.value)} required rightSection={ownerStep === 'verified'
            ? <IconCheck size={16} color="#22c55e"/>
            : ownerStep === 'checking'
                ? <Loader size={14}/>
                : null}/>
            {ownerStep === 'idle' && (<Button type="submit" color="violet" leftSection={<IconWorld size={16}/>}>
                Check Ownership
              </Button>)}
          </Group>
        </form>

        {/* ── Step: Generating token (checking) ── */}
        {ownerStep === 'checking' && (<Group py="sm">
            <Loader size="sm" color="violet"/>
            <Text size="sm" c="dimmed">Generating verification token for <strong>{urlInput}</strong>…</Text>
          </Group>)}

        {/* ── Step: Token generated — awaiting embed + verify ── */}
        {ownerStep === 'token_pending' && ownerToken && (<Stack mt="xs">
            <Alert icon={<IconLock size={16}/>} color="orange" title={`Verify ownership of ${ownerDomain}`} variant="light">
              Domain not yet verified. Follow the steps below, then click <strong>Verify Ownership</strong>.
            </Alert>

            <Paper p="md" radius="sm" withBorder style={{ backgroundColor: '#0f172a', borderColor: '#475569' }}>
              <Text size="xs" fw={600} c="dimmed" mb={6}>STEP 1 — Paste this inside the <Code>&lt;head&gt;</Code> of your homepage:</Text>
              <Box style={{ position: 'relative' }}>
                <Code block style={{ fontSize: '0.77rem', whiteSpace: 'pre-wrap', wordBreak: 'break-all', paddingRight: 40 }}>
            {`<meta name="zap-site-verification" content="${ownerToken}" />
<meta name="owner-email" content="${user?.email || 'your-email@example.com'}" />`}
                </Code>
                <CopyButton value={`<meta name="zap-site-verification" content="${ownerToken}" />\n<meta name="owner-email" content="${user?.email || 'your-email@example.com'}" />`} timeout={2000}>
                  {({ copied, copy }) => (<Tooltip label={copied ? 'Copied!' : 'Copy'}>
                      <ActionIcon onClick={copy} color={copied ? 'teal' : 'gray'} variant="subtle" size="sm" style={{ position: 'absolute', top: 6, right: 6 }}>
                        {copied ? <IconCheck size={14}/> : <IconCopy size={14}/>}
                      </ActionIcon>
                    </Tooltip>)}
                </CopyButton>
              </Box>
              <Text size="xs" c="dimmed" mt={8}>
                The <Code>owner-email</Code> must match your account email: <strong>{user?.email}</strong>
              </Text>
            </Paper>

            <Text size="xs" fw={600} c="dimmed">STEP 2 — After publishing the tags on your live site, click Verify:</Text>

            {ownerError && (<Alert icon={<IconX size={14}/>} color="red" title="Verification Failed" variant="light">
                {ownerError}
              </Alert>)}

            <Group>
              <Button color="green" loading={ownerVerifying} leftSection={<IconShieldCheck size={16}/>} onClick={handleVerifyOwnership}>
                Verify Ownership
              </Button>
              <Button variant="subtle" color="gray" size="sm" onClick={() => { setOwnerStep('idle'); setOwnerToken(null); setOwnerError(null); }}>
                Cancel
              </Button>
            </Group>
          </Stack>)}

        {/* ── Step: Verified — ready to scan ── */}
        {ownerStep === 'verified' && (<Stack mt="xs">
            <Alert icon={<IconCheck size={16}/>} color="green" title={`✓ Ownership verified for ${ownerDomain || urlInput}`} variant="light">
              You are confirmed as the owner. Click <strong>Start Security Scan</strong> to begin the ZAP vulnerability scan.
            </Alert>

            <Group>
              <Button color="violet" size="md" loading={loading} leftSection={<IconRadar size={18}/>} onClick={handleStartScan}>
                Start Security Scan
              </Button>
              <Button variant="subtle" color="gray" size="sm" onClick={() => { setOwnerStep('idle'); setUrlInput(''); setOwnerToken(null); setOwnerDomain(null); }}>
                Scan a Different Domain
              </Button>
            </Group>
          </Stack>)}
      </Paper>

      {/* Live Active Scan Monitor */}
      {activeScan && (<Paper p="xl" radius="md" mb="xl" withBorder style={{ backgroundColor: '#0f172a', borderColor: '#8b5cf6' }}>
          <Group justify="space-between" mb="xs">
            <Group>
              <IconRadar size={24} color="#8b5cf6"/>
              <div>
                <Text fw={700} size="md">Active Scan Monitor</Text>
                <Text size="xs" c="dimmed">{activeScan.url}</Text>
              </div>
            </Group>
            <Group gap="xs">
              <Button size="xs" variant="light" color="violet" leftSection={<IconEye size={14}/>} onClick={() => handleInspectScan(activeScan)}>
                Inspect Results
              </Button>
              <Badge color={activeScan.status === 'completed' ? 'green' : 'violet'} variant="filled">
                {activeScan.status.replace(/_/g, ' ').toUpperCase()} ({activeScan.progress}%)
              </Badge>
            </Group>
          </Group>

          <Progress value={activeScan.progress} animated={activeScan.status !== 'completed'} color="violet" size="lg" radius="xl" mb="md"/>

          {activeScan.summary && (<Grid mt="md">
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Card padding="sm" radius="md" withBorder style={{ backgroundColor: '#450a0a', borderColor: '#991b1b' }}>
                  <Text size="xs" c="red.2">High Risk</Text>
                  <Text fw={800} size="xl" c="red.4">{activeScan.summary.high}</Text>
                </Card>
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Card padding="sm" radius="md" withBorder style={{ backgroundColor: '#451a03', borderColor: '#9a3412' }}>
                  <Text size="xs" c="orange.2">Medium Risk</Text>
                  <Text fw={800} size="xl" c="orange.4">{activeScan.summary.medium}</Text>
                </Card>
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Card padding="sm" radius="md" withBorder style={{ backgroundColor: '#422006', borderColor: '#a16207' }}>
                  <Text size="xs" c="yellow.2">Low Risk</Text>
                  <Text fw={800} size="xl" c="yellow.4">{activeScan.summary.low}</Text>
                </Card>
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Card padding="sm" radius="md" withBorder style={{ backgroundColor: '#0284c7', borderColor: '#0369a1' }}>
                  <Text size="xs" c="blue.2">Informational</Text>
                  <Text fw={800} size="xl" c="white">{activeScan.summary.info}</Text>
                </Card>
              </Grid.Col>
            </Grid>)}

          {activeScan.status === 'completed' && (<Group justify="flex-end" mt="md">
              <Menu shadow="md" width={180} position="bottom-end">
                <Menu.Target>
                  <Button color="green" leftSection={<IconFileDownload size={18}/>}>
                    Export Report
                  </Button>
                </Menu.Target>

                <Menu.Dropdown>
                  <Menu.Label>Export Format</Menu.Label>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${activeScan.uuid}&format=pdf`} target="_blank" leftSection={<IconFileDownload size={16} color="#ef4444"/>}>
                    PDF Document
                  </Menu.Item>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${activeScan.uuid}&format=csv`} target="_blank" leftSection={<IconFileSpreadsheet size={16} color="#22c55e"/>}>
                    CSV Spreadsheet
                  </Menu.Item>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${activeScan.uuid}&format=json`} target="_blank" leftSection={<IconCode size={16} color="#3b82f6"/>}>
                    JSON Raw Data
                  </Menu.Item>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${activeScan.uuid}&format=html`} target="_blank" leftSection={<IconFileText size={16} color="#eab308"/>}>
                    HTML Web Report
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>)}
        </Paper>)}

      {/* Historical Scans Table */}
      <Paper p="xl" radius="md" withBorder style={{ backgroundColor: '#1e293b', borderColor: '#334155' }}>
        <Group justify="space-between" mb="md">
          <Title order={4}>Recent Scan History</Title>
          <Group gap="xs">
            {scanHistory.length > 0 && (<Button size="xs" variant="subtle" color="red" leftSection={<IconTrash size={14}/>} onClick={handleClearAllHistory}>
                Clear All History
              </Button>)}
            <ActionIcon variant="subtle" color="gray" onClick={loadUserDataAndHistory}>
              <IconRefresh size={18}/>
            </ActionIcon>
          </Group>
        </Group>

        {scanHistory.length === 0 ? (<Text c="dimmed" ta="center" py="lg">
            No scans performed yet. Enter a URL above to start your first OWASP ZAP scan!
          </Text>) : (<Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Target URL</Table.Th>
                <Table.Th>Status</Table.Th>
                <Table.Th>Findings</Table.Th>
                <Table.Th>Date</Table.Th>
                <Table.Th style={{ textAlign: 'right' }}>Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {scanHistory.map((scan) => (<Table.Tr key={scan.uuid}>
                  <Table.Td style={{ fontWeight: 600 }}>{scan.url}</Table.Td>
                  <Table.Td>
                    <Badge color={scan.status === 'completed' ? 'green' : 'violet'}>
                      {scan.status.replace(/_/g, ' ')}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    {scan.summary ? (<Group gap={6}>
                        <Badge color="red" size="xs">{scan.summary.high} High</Badge>
                        <Badge color="orange" size="xs">{scan.summary.medium} Med</Badge>
                        <Badge color="yellow" size="xs">{scan.summary.low} Low</Badge>
                      </Group>) : (<Text size="xs" c="dimmed">In progress</Text>)}
                  </Table.Td>
                  <Table.Td style={{ fontSize: '0.85rem' }}>
                    {new Date(scan.startedAt).toLocaleString()}
                  </Table.Td>
                  <Table.Td style={{ textAlign: 'right' }}>
                    <Group gap="xs" justify="flex-end">
                      <Button size="xs" variant="light" color="violet" leftSection={<IconEye size={14}/>} onClick={() => handleInspectScan(scan)}>
                        Inspect
                      </Button>

                      <Menu shadow="md" width={170} position="bottom-end">
                        <Menu.Target>
                          <Tooltip label="Export Scan Report">
                            <ActionIcon variant="filled" color="green" size="sm">
                              <IconFileDownload size={14}/>
                            </ActionIcon>
                          </Tooltip>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Label>Format</Menu.Label>
                          <Menu.Item component="a" href={`/api/reports/export?uuid=${scan.uuid}&format=pdf`} target="_blank" leftSection={<IconFileDownload size={14} color="#ef4444"/>}>
                            PDF Document
                          </Menu.Item>
                          <Menu.Item component="a" href={`/api/reports/export?uuid=${scan.uuid}&format=csv`} target="_blank" leftSection={<IconFileSpreadsheet size={14} color="#22c55e"/>}>
                            CSV File
                          </Menu.Item>
                          <Menu.Item component="a" href={`/api/reports/export?uuid=${scan.uuid}&format=json`} target="_blank" leftSection={<IconCode size={14} color="#3b82f6"/>}>
                            JSON Format
                          </Menu.Item>
                          <Menu.Item component="a" href={`/api/reports/export?uuid=${scan.uuid}&format=html`} target="_blank" leftSection={<IconFileText size={14} color="#eab308"/>}>
                            HTML Report
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>

                      <Tooltip label="Delete Scan">
                        <ActionIcon variant="light" color="red" size="sm" onClick={() => handleDeleteScan(scan.uuid)}>
                          <IconTrash size={14}/>
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>))}
            </Table.Tbody>
          </Table>)}
      </Paper>

      {/* Inspect Scan Details Modal */}
      <Modal opened={inspectModalOpened} onClose={() => setInspectModalOpened(false)} title={<Group gap="xs">
            <IconBug size={20} color="#8b5cf6"/>
            <Text fw={700} size="lg">
              Security Audit Findings
            </Text>
          </Group>} size="lg" radius="md">
        {inspectedScan ? (<Stack gap="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed">
                  Target URL
                </Text>
                <Text fw={600} size="sm">
                  {inspectedScan.url}
                </Text>
              </div>
              <Badge color={inspectedScan.status === 'completed' ? 'green' : 'violet'}>
                {inspectedScan.status.replace(/_/g, ' ').toUpperCase()} ({inspectedScan.progress}%)
              </Badge>
            </Group>

            {/* Risk Summary Grid */}
            {inspectedScan.summary && (<Grid>
                <Grid.Col span={3}>
                  <Paper p="xs" radius="sm" bg="rgba(239, 68, 68, 0.15)" style={{ border: '1px solid #ef4444', textAlign: 'center' }}>
                    <Text size="xs" c="red.4">High</Text>
                    <Text fw={800} size="lg" c="red.4">{inspectedScan.summary.high}</Text>
                  </Paper>
                </Grid.Col>
                <Grid.Col span={3}>
                  <Paper p="xs" radius="sm" bg="rgba(249, 115, 22, 0.15)" style={{ border: '1px solid #f97316', textAlign: 'center' }}>
                    <Text size="xs" c="orange.4">Medium</Text>
                    <Text fw={800} size="lg" c="orange.4">{inspectedScan.summary.medium}</Text>
                  </Paper>
                </Grid.Col>
                <Grid.Col span={3}>
                  <Paper p="xs" radius="sm" bg="rgba(234, 179, 8, 0.15)" style={{ border: '1px solid #eab308', textAlign: 'center' }}>
                    <Text size="xs" c="yellow.4">Low</Text>
                    <Text fw={800} size="lg" c="yellow.4">{inspectedScan.summary.low}</Text>
                  </Paper>
                </Grid.Col>
                <Grid.Col span={3}>
                  <Paper p="xs" radius="sm" bg="rgba(59, 130, 246, 0.15)" style={{ border: '1px solid #3b82f6', textAlign: 'center' }}>
                    <Text size="xs" c="blue.4">Info</Text>
                    <Text fw={800} size="lg" c="blue.4">{inspectedScan.summary.info}</Text>
                  </Paper>
                </Grid.Col>
              </Grid>)}

            <Divider label="Detailed Vulnerability List" labelPosition="center" my="xs"/>

            {inspectLoading ? (<Text c="dimmed" ta="center" py="md">
                Loading vulnerability alerts...
              </Text>) : !inspectedScan.alerts || inspectedScan.alerts.length === 0 ? (<Alert color="green" icon={<IconCheck size={18}/>} title="Clean Scan">
                No vulnerabilities were detected for this scan!
              </Alert>) : (<Accordion variant="separated" radius="md">
                {inspectedScan.alerts.map((alertItem, idx) => (<Accordion.Item key={idx} value={`alert-${idx}`}>
                    <Accordion.Control>
                      <Group justify="space-between">
                        <Text fw={600} size="sm">
                          {idx + 1}. {alertItem.name || alertItem.alert}
                        </Text>
                        <Badge color={getRiskBadgeColor(alertItem.risk)} variant="filled" size="xs">
                          {alertItem.risk || 'Info'}
                        </Badge>
                      </Group>
                    </Accordion.Control>

                    <Accordion.Panel>
                      <Stack gap="xs">
                        <Text size="xs" c="dimmed">
                          <strong>URL:</strong> <code>{alertItem.url || inspectedScan.url}</code>
                        </Text>
                        {alertItem.param && (<Text size="xs" c="dimmed">
                            <strong>Parameter:</strong> <code>{alertItem.param}</code>
                          </Text>)}
                        {alertItem.description && (<div>
                            <Text fw={600} size="xs" c="gray.4" mb={2}>
                              Description & Attack Mechanics:
                            </Text>
                            <Text size="xs" c="gray.3" style={{ lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                              {alertItem.description}
                            </Text>
                          </div>)}
                        {alertItem.solution && (<div>
                            <Text fw={600} size="xs" c="green.4" mt="xs" mb={2}>
                              Step-by-Step Remediation / Fix Guide:
                            </Text>
                            <Text size="xs" c="green.3" style={{ lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                              {alertItem.solution}
                            </Text>
                          </div>)}
                      </Stack>
                    </Accordion.Panel>
                  </Accordion.Item>))}
              </Accordion>)}

            {/* Modal Export Footer */}
            <Group justify="flex-end" mt="md">
              <Menu shadow="md" width={180} position="bottom-end">
                <Menu.Target>
                  <Button color="green" leftSection={<IconFileDownload size={16}/>}>
                    Export Report
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Label>Export Format</Menu.Label>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${inspectedScan.uuid}&format=pdf`} target="_blank" leftSection={<IconFileDownload size={14} color="#ef4444"/>}>
                    PDF Document
                  </Menu.Item>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${inspectedScan.uuid}&format=csv`} target="_blank" leftSection={<IconFileSpreadsheet size={14} color="#22c55e"/>}>
                    CSV Spreadsheet
                  </Menu.Item>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${inspectedScan.uuid}&format=json`} target="_blank" leftSection={<IconCode size={14} color="#3b82f6"/>}>
                    JSON Raw Data
                  </Menu.Item>
                  <Menu.Item component="a" href={`/api/reports/export?uuid=${inspectedScan.uuid}&format=html`} target="_blank" leftSection={<IconFileText size={14} color="#eab308"/>}>
                    HTML Web Report
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>
          </Stack>) : null}
      </Modal>
    </Container>);
}
