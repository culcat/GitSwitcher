export interface GitProfile {
  id: string;
  name: string;
  email: string;
  transport: 'ssh' | 'https';
  sshKeyPath?: string;      // путь до id_rsa/id_ed25519
  sshHostAlias?: string;    // Host в ~/.ssh/config
  sshHostName?: string;     // github.com/gitlab.com
  useSshAgent?: boolean;    // авто-добавлять ключ
  isDefault?: boolean;
}