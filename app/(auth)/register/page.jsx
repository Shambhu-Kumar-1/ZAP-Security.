'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Paper, Title, Text, TextInput, PasswordInput, Button, Container, Alert, Stack, Anchor, } from '@mantine/core';
import { IconShieldCheck, IconAlertCircle } from '@tabler/icons-react';
export default function RegisterPage() {
    const router = useRouter();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to register');
            }
            router.push('/dashboard');
            router.refresh();
        }
        catch (err) {
            setError(err.message);
        }
        finally {
            setLoading(false);
        }
    };
    return (<Container size={420} my={80}>
      <Stack align="center" mb={20}>
        <IconShieldCheck size={48} color="#8b5cf6"/>
        <Title textWrap="balance" ta="center" size="h2" fw={800}>
          Create Account
        </Title>
        <Text c="dimmed" size="sm" ta="center">
          Register to access the OWASP ZAP Web Interface
        </Text>
      </Stack>

      <Paper radius="md" p="xl" withBorder style={{ backgroundColor: '#1e293b', borderColor: '#334155' }}>
        {error && (<Alert icon={<IconAlertCircle size={16}/>} color="red" title="Registration Error" mb="md">
            {error}
          </Alert>)}

        <form onSubmit={handleSubmit}>
          <Stack>
            <TextInput label="Full Name" placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)}/>

            <TextInput required label="Email Address" placeholder="admin@example.com" value={email} onChange={(e) => setEmail(e.target.value)}/>

            <PasswordInput required label="Password" placeholder="Minimum 6 characters" value={password} onChange={(e) => setPassword(e.target.value)}/>

            <Button type="submit" fullWidth loading={loading} color="violet" mt="md">
              Create Account
            </Button>
          </Stack>
        </form>

        <Text ta="center" size="sm" mt="md">
          Already have an account?{' '}
          <Anchor component={Link} href="/login" c="violet">
            Sign in
          </Anchor>
        </Text>
      </Paper>
    </Container>);
}
