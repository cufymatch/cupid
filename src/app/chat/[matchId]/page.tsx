'use client';
import { useParams } from 'next/navigation';
import ChatView from '@/components/ChatView';

export default function ChatPage() {
  const params = useParams();
  const matchId = params.matchId as string;

  return <ChatView matchId={matchId} />;
}
