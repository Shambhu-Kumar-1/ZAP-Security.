'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Container, Title, Text, Button, Group, Stack, Card, Grid, ThemeIcon, Badge, Paper, SimpleGrid, Box, Progress, Tabs, Code, } from '@mantine/core';
import { IconShieldCheck, IconRadar, IconFileDownload, IconLock, IconArrowRight, IconLogin2, IconUserCheck, IconUserPlus, IconFileSpreadsheet, IconCode, IconFileText, IconSparkles, IconDeviceAnalytics, } from '@tabler/icons-react';
export default function HomePage() {
    const [isAuthenticated, setIsAuthenticated] = useState(null);
    const [selectedFormat, setSelectedFormat] = useState('csv');
    useEffect(() => {
        fetch('/api/auth/me')
            .then((res) => res.json())
            .then((data) => {
            setIsAuthenticated(!!data.authenticated);
        })
            .catch(() => {
            setIsAuthenticated(false);
        });
    }, []);
    return (<Box style={{
            minHeight: '100vh',
            backgroundColor: '#0b0f19',
            color: '#f3f4f6',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, system-ui, sans-serif',
        }}>
      {/* Sticky Glassmorphism Header */}
      <Paper p="md" style={{
            position: 'sticky',
            top: 0,
            zIndex: 100,
            backgroundColor: 'rgba(11, 15, 25, 0.85)',
            backdropFilter: 'blur(16px)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }} radius={0}>
        <Container size="lg">
          <Group justify="space-between">
            <Group gap="xs">
              <ThemeIcon size="lg" radius="md" variant="gradient" gradient={{ from: 'violet', to: 'indigo', deg: 135 }}>
                <IconShieldCheck size={22}/>
              </ThemeIcon>
              <Text fw={800} size="lg" c="white" style={{ letterSpacing: '-0.3px' }}>
                ZAP <Text span c="violet.4">Security Portal</Text>
              </Text>
            </Group>

            <Group gap="sm">
              {isAuthenticated === true ? (<Button component={Link} href="/dashboard" variant="gradient" gradient={{ from: 'violet', to: 'indigo' }} leftSection={<IconUserCheck size={18}/>} radius="md">
                  Go to Dashboard
                </Button>) : (<>
                  <Button component={Link} href="/login" variant="subtle" c="gray.3" leftSection={<IconLogin2 size={18}/>} radius="md">
                    Log In
                  </Button>
                  <Button component={Link} href="/register" variant="gradient" gradient={{ from: 'violet', to: 'indigo' }} leftSection={<IconUserPlus size={18}/>} radius="md">
                    Get Started Free
                  </Button>
                </>)}
            </Group>
          </Group>
        </Container>
      </Paper>

      {/* Hero Section with Ambient Gradient Radial */}
      <Box style={{
            position: 'relative',
            overflow: 'hidden',
            background: 'radial-gradient(circle at 50% 20%, rgba(139, 92, 246, 0.18), transparent 60%)',
            paddingTop: 80,
            paddingBottom: 80,
        }}>
        <Container size="lg">
          <Stack align="center" gap="lg" style={{ textAlign: 'center' }}>
            <Badge variant="outline" color="violet" size="lg" radius="xl" leftSection={<IconSparkles size={14}/>} style={{
            borderColor: 'rgba(167, 139, 250, 0.4)',
            backgroundColor: 'rgba(139, 92, 246, 0.1)',
            textTransform: 'none',
            letterSpacing: '0.2px',
        }}>
              Enterprise OWASP ZAP Scanner & Vulnerability Engine
            </Badge>

            <Title order={1} fw={900} c="white" style={{
            fontSize: 'clamp(2.4rem, 5vw, 3.8rem)',
            lineHeight: 1.15,
            letterSpacing: '-1px',
            maxWidth: 900,
        }}>
              Uncover Vulnerabilities Before <br />
              <Text span variant="gradient" gradient={{ from: '#a78bfa', to: '#60a5fa', deg: 45 }} inherit>
                Attackers Do
              </Text>
            </Title>

            <Text c="gray.4" size="lg" style={{ maxWidth: 720, lineHeight: 1.6 }}>
              Automate full-spectrum OWASP security scans for your web applications. Monitor real-time attack progress
              and export comprehensive security audit reports in <strong>PDF, CSV, JSON, and HTML</strong> formats.
            </Text>

            <Group justify="center" mt="md" gap="md">
              {isAuthenticated === true ? (<Button component={Link} href="/dashboard" size="xl" variant="gradient" gradient={{ from: 'violet', to: 'indigo' }} rightSection={<IconArrowRight size={22}/>} radius="md" style={{ boxShadow: '0 10px 25px -5px rgba(139, 92, 246, 0.4)' }}>
                  Launch Dashboard
                </Button>) : (<>
                  <Button component={Link} href="/login" size="xl" variant="gradient" gradient={{ from: 'violet', to: 'indigo' }} rightSection={<IconArrowRight size={22}/>} radius="md" style={{ boxShadow: '0 10px 25px -5px rgba(139, 92, 246, 0.4)' }}>
                    Start Free Scan
                  </Button>
                  <Button component={Link} href="/register" size="xl" variant="outline" color="gray" radius="md" style={{ borderColor: 'rgba(255, 255, 255, 0.15)', color: '#f3f4f6' }}>
                    Create Account
                  </Button>
                </>)}
            </Group>
          </Stack>

          {/* Interactive Live Scanner Preview Card */}
          <Paper mt={60} p="xl" radius="lg" style={{
            backgroundColor: 'rgba(17, 24, 39, 0.75)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(139, 92, 246, 0.3)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
        }}>
            <Group justify="space-between" mb="md">
              <Group gap="xs">
                <ThemeIcon color="violet" radius="md" variant="light" size="md">
                  <IconRadar size={18}/>
                </ThemeIcon>
                <Text fw={700} c="white">
                  Target: <Text span c="violet.3">https://example-app.com</Text>
                </Text>
              </Group>
              <Badge color="green" variant="filled">
                SCAN COMPLETE (100%)
              </Badge>
            </Group>

            <Progress value={100} color="violet" size="md" radius="xl" mb="lg"/>

            <Grid mb="lg">
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Paper p="sm" radius="md" bg="rgba(239, 68, 68, 0.1)" style={{ border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                  <Text size="xs" c="red.3">High Risk</Text>
                  <Text fw={800} size="xl" c="red.4">2</Text>
                </Paper>
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Paper p="sm" radius="md" bg="rgba(249, 115, 22, 0.1)" style={{ border: '1px solid rgba(249, 115, 22, 0.3)' }}>
                  <Text size="xs" c="orange.3">Medium Risk</Text>
                  <Text fw={800} size="xl" c="orange.4">4</Text>
                </Paper>
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Paper p="sm" radius="md" bg="rgba(234, 179, 8, 0.1)" style={{ border: '1px solid rgba(234, 179, 8, 0.3)' }}>
                  <Text size="xs" c="yellow.3">Low Risk</Text>
                  <Text fw={800} size="xl" c="yellow.4">9</Text>
                </Paper>
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 3 }}>
                <Paper p="sm" radius="md" bg="rgba(59, 130, 246, 0.1)" style={{ border: '1px solid rgba(59, 130, 246, 0.3)' }}>
                  <Text size="xs" c="blue.3">Informational</Text>
                  <Text fw={800} size="xl" c="blue.3">15</Text>
                </Paper>
              </Grid.Col>
            </Grid>

            <Group justify="space-between" align="center" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: 16 }}>
              <Text size="xs" c="gray.4">
                Available Export Formats:
              </Text>
              <Group gap="xs">
                <Badge variant="light" color="red" leftSection={<IconFileDownload size={12}/>}>
                  PDF
                </Badge>
                <Badge variant="light" color="green" leftSection={<IconFileSpreadsheet size={12}/>}>
                  CSV
                </Badge>
                <Badge variant="light" color="blue" leftSection={<IconCode size={12}/>}>
                  JSON
                </Badge>
                <Badge variant="light" color="yellow" leftSection={<IconFileText size={12}/>}>
                  HTML
                </Badge>
              </Group>
            </Group>
          </Paper>
        </Container>
      </Box>

      {/* Multi-Format Export Section */}
      <Container size="lg" py={80}>
        <Stack align="center" mb={50} style={{ textAlign: 'center' }}>
          <Badge color="cyan" size="md" variant="light" radius="xl">
            📊 Flexible Reporting Formats
          </Badge>
          <Title order={2} fw={800} c="white" style={{ fontSize: '2rem' }}>
            Export Audit Reports in Any Format You Need
          </Title>
          <Text c="gray.4" size="md" style={{ maxWidth: 650 }}>
            Whether you need executive PDF reports for stakeholders, CSV spreadsheets for compliance,
            or raw JSON output for your SIEM pipeline, we have you covered.
          </Text>
        </Stack>

        <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="lg">
          <Card p="lg" radius="md" style={{
            backgroundColor: 'rgba(17, 24, 39, 0.6)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
        }}>
            <ThemeIcon color="red" size="xl" radius="md" mb="md" variant="light">
              <IconFileDownload size={26}/>
            </ThemeIcon>
            <Text fw={700} size="lg" c="white" mb="xs">
              PDF Documents
            </Text>
            <Text size="sm" c="gray.4" style={{ lineHeight: 1.5 }}>
              Clean, formatted executive reports complete with risk severity counts, vulnerability summaries, and remediation instructions.
            </Text>
          </Card>

          <Card p="lg" radius="md" style={{
            backgroundColor: 'rgba(17, 24, 39, 0.6)',
            border: '1px solid rgba(34, 197, 94, 0.3)',
        }}>
            <ThemeIcon color="green" size="xl" radius="md" mb="md" variant="light">
              <IconFileSpreadsheet size={26}/>
            </ThemeIcon>
            <Text fw={700} size="lg" c="white" mb="xs">
              CSV Spreadsheets
            </Text>
            <Text size="sm" c="gray.4" style={{ lineHeight: 1.5 }}>
              Tabular output formatted for Excel, Google Sheets, or internal issue trackers. Easily filter by risk level or vulnerability type.
            </Text>
          </Card>

          <Card p="lg" radius="md" style={{
            backgroundColor: 'rgba(17, 24, 39, 0.6)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
        }}>
            <ThemeIcon color="blue" size="xl" radius="md" mb="md" variant="light">
              <IconCode size={26}/>
            </ThemeIcon>
            <Text fw={700} size="lg" c="white" mb="xs">
              JSON Raw Data
            </Text>
            <Text size="sm" c="gray.4" style={{ lineHeight: 1.5 }}>
              Machine-readable structured JSON format. Perfect for integrating scan results into CI/CD pipelines, SIEMs, or custom scripts.
            </Text>
          </Card>

          <Card p="lg" radius="md" style={{
            backgroundColor: 'rgba(17, 24, 39, 0.6)',
            border: '1px solid rgba(234, 179, 8, 0.3)',
        }}>
            <ThemeIcon color="yellow" size="xl" radius="md" mb="md" variant="light">
              <IconFileText size={26}/>
            </ThemeIcon>
            <Text fw={700} size="lg" c="white" mb="xs">
              HTML Web Reports
            </Text>
            <Text size="sm" c="gray.4" style={{ lineHeight: 1.5 }}>
              Standalone, responsive web pages viewable directly in any browser without needing external software.
            </Text>
          </Card>
        </SimpleGrid>

        {/* Live Code Preview Tabs */}
        <Paper mt={40} p="md" radius="md" style={{
            backgroundColor: '#070a11',
            border: '1px solid rgba(255, 255, 255, 0.1)',
        }}>
          <Tabs value={selectedFormat} onChange={(v) => setSelectedFormat(v || 'csv')}>
            <Tabs.List mb="md">
              <Tabs.Tab value="csv" leftSection={<IconFileSpreadsheet size={16} color="#22c55e"/>}>
                CSV Sample Output
              </Tabs.Tab>
              <Tabs.Tab value="json" leftSection={<IconCode size={16} color="#3b82f6"/>}>
                JSON Sample Structure
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="csv">
              <Code block bg="transparent" c="green.3" style={{ fontSize: '0.85rem' }}>
                {`"Alert Name","Risk Level","Confidence","Target URL","Description","Solution"
"Cross-Site Scripting (Reflected)","High","High","https://example.com/search","Reflected XSS allowed script injection","Encode input parameters"
"SQL Injection","High","High","https://example.com/api/users","Unescaped SQL query parameter","Use parameterized queries"
"Missing Anti-CSRF Tokens","Medium","Medium","https://example.com/login","Form lacks CSRF protection","Implement SameSite cookies"`}
              </Code>
            </Tabs.Panel>

            <Tabs.Panel value="json">
              <Code block bg="transparent" c="blue.3" style={{ fontSize: '0.85rem' }}>
                {`{
  "scanUuid": "9b1deb4d-3b7d-4b69-9b7e-c2f4231f2345",
  "targetUrl": "https://example.com",
  "status": "completed",
  "summary": { "high": 2, "medium": 4, "low": 9, "info": 15 },
  "alertsCount": 30,
  "alerts": [
    { "name": "Cross-Site Scripting (Reflected)", "risk": "High", "confidence": "High" }
  ]
}`}
              </Code>
            </Tabs.Panel>
          </Tabs>
        </Paper>
      </Container>

      {/* Core Platform Capabilities Grid */}
      <Box style={{ backgroundColor: 'rgba(17, 24, 39, 0.5)', borderTop: '1px solid rgba(255, 255, 255, 0.05)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }} py={80}>
        <Container size="lg">
          <Stack align="center" mb={50} style={{ textAlign: 'center' }}>
            <Title order={2} fw={800} c="white" style={{ fontSize: '2rem' }}>
              Built for Security Operations & Developers
            </Title>
            <Text c="gray.4" size="md">
              Full-featured OWASP security testing platform powered by Next.js and Firebase Firestore.
            </Text>
          </Stack>

          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="xl">
            <Card p="xl" radius="md" bg="rgba(11, 15, 25, 0.8)" style={{ border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <ThemeIcon color="violet" size="xl" radius="md" mb="md" variant="light">
                <IconRadar size={28}/>
              </ThemeIcon>
              <Text fw={700} size="lg" c="white" mb="xs">
                Two-Phase Automated Scanning
              </Text>
              <Text size="sm" c="gray.4" style={{ lineHeight: 1.6 }}>
                Applies Spider crawling to discover all site endpoints followed by deep Active scanning to detect security risks.
              </Text>
            </Card>

            <Card p="xl" radius="md" bg="rgba(11, 15, 25, 0.8)" style={{ border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <ThemeIcon color="cyan" size="xl" radius="md" mb="md" variant="light">
                <IconDeviceAnalytics size={28}/>
              </ThemeIcon>
              <Text fw={700} size="lg" c="white" mb="xs">
                Real-Time Attack Progress
              </Text>
              <Text size="sm" c="gray.4" style={{ lineHeight: 1.6 }}>
                Live progress indicators update as OWASP ZAP evaluates security rules, categorizing findings into High, Med, Low, and Info.
              </Text>
            </Card>

            <Card p="xl" radius="md" bg="rgba(11, 15, 25, 0.8)" style={{ border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <ThemeIcon color="indigo" size="xl" radius="md" mb="md" variant="light">
                <IconLock size={28}/>
              </ThemeIcon>
              <Text fw={700} size="lg" c="white" mb="xs">
                Role-Based Access Control
              </Text>
              <Text size="sm" c="gray.4" style={{ lineHeight: 1.6 }}>
                Integrated authentication with session cookies, bcrypt password hashing, and Firestore security rule enforcement.
              </Text>
            </Card>
          </SimpleGrid>
        </Container>
      </Box>

      {/* Footer */}
      <Box py="xl" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', backgroundColor: '#070a11' }}>
        <Container size="lg">
          <Group justify="space-between">
            <Group gap="xs">
              <ThemeIcon size="sm" radius="sm" color="violet" variant="filled">
                <IconShieldCheck size={14}/>
              </ThemeIcon>
              <Text size="xs" c="gray.5">
                © {new Date().getFullYear()} ZAP OWASP Web Security Portal. All rights reserved.
              </Text>
            </Group>
            <Group gap="lg">
              <Text component={Link} href="/login" size="xs" c="gray.4" style={{ textDecoration: 'none' }}>
                Login
              </Text>
              <Text component={Link} href="/register" size="xs" c="gray.4" style={{ textDecoration: 'none' }}>
                Register
              </Text>
              <Text component={Link} href="/dashboard" size="xs" c="gray.4" style={{ textDecoration: 'none' }}>
                Dashboard
              </Text>
            </Group>
          </Group>
        </Container>
      </Box>
    </Box>);
}
