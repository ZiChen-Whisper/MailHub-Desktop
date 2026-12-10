import { useSyncExternalStore } from 'react';
import { Button, Chip, ProgressBar, Table } from '@heroui/react';
import { ArrowRotateRight, Check } from '@gravity-ui/icons';
import { errors, type Account, type Schema } from '../workspace';

const compact = window.matchMedia('(max-width: 650px)');
function watchWidth(notify: () => void) {
  compact.addEventListener('change', notify);
  return () => compact.removeEventListener('change', notify);
}
const jobNames: Record<string, string> = {
  headers: '邮件同步',
  'body-index': '正文索引',
  flags: '更新已读状态',
  trash: '移至垃圾箱',
  cleanup: '清理数据',
};
const jobStates: Record<string, string> = {
  pending: '排队中',
  running: '执行中',
  retry: '等待重试',
  paused: '已暂停',
  'auth-required': '需要授权',
  completed: '已完成',
  failed: '未完成',
  canceled: '已取消',
};
type Job = Schema['Job'];

function Progress({ job, narrow }: { job: Job; narrow: boolean }) {
  const total = job.progressTotal;
  const counted = total != null && total > 0;
  const amount = counted
    ? `${job.progressDone} / ${total}`
    : job.progressDone > 0
      ? String(job.progressDone)
      : job.kind === 'headers' && job.state === 'completed' && total === 0
        ? '无新邮件'
        : '';
  if (!amount)
    return narrow ? null : (
      <span className="job-progress" aria-label="暂无进度">
        —
      </span>
    );
  return (
    <div className="job-progress">
      {counted && job.state === 'running' && (
        <ProgressBar
          size="sm"
          aria-label="任务进度"
          value={job.progressDone}
          maxValue={total}
          valueLabel={amount}
        >
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}
      <span>{amount}</span>
    </div>
  );
}

export function ActivityTable({
  jobs,
  accounts,
  shortDate,
  onRetry,
}: {
  jobs: Job[];
  accounts: Account[];
  shortDate: (date: string) => string;
  onRetry: (id: string) => void;
}) {
  const narrow = useSyncExternalStore(watchWidth, () => compact.matches);
  const columns = narrow ? ['任务 / 邮箱', '状态'] : ['任务 / 邮箱', '进度', '状态'];
  return (
    <Table variant="secondary" className="jobs-table">
      <Table.Content aria-label="同步记录">
        <Table.Header>
          {columns.map((title, index) => (
            <Table.Column key={title} id={title} isRowHeader={index === 0}>
              {title}
            </Table.Column>
          ))}
        </Table.Header>
        <Table.Body>
          {jobs.map((job) => {
            const retryable = ['retry', 'failed', 'paused', 'auth-required'].includes(job.state);
            const color =
              job.state === 'completed'
                ? 'success'
                : job.state === 'failed'
                  ? 'danger'
                  : retryable
                    ? 'warning'
                    : 'default';
            const name = jobNames[job.kind] ?? '邮件任务';
            const account =
              accounts.find((a) => a.accountId === job.accountId)?.address ?? '本地工作区';
            return (
              <Table.Row key={job.jobId} id={job.jobId} textValue={name + ' ' + account}>
                <Table.Cell>
                  <div className="job-description">
                    <span className="job-icon" aria-hidden="true">
                      {job.state === 'completed' ? (
                        <Check width={16} />
                      ) : (
                        <ArrowRotateRight
                          width={16}
                          className={job.state === 'running' ? 'spinning' : ''}
                        />
                      )}
                    </span>
                    <div>
                      <strong>{name}</strong>
                      <small>{account}</small>
                      {job.lastErrorCode && (
                        <p className="job-error">
                          {errors[job.lastErrorCode] ?? '操作暂未完成，请重试或检查邮箱配置'}
                        </p>
                      )}
                      {narrow && <Progress job={job} narrow />}
                    </div>
                  </div>
                </Table.Cell>
                {!narrow && (
                  <Table.Cell>
                    <Progress job={job} narrow={false} />
                  </Table.Cell>
                )}
                <Table.Cell>
                  <div className="job-status">
                    <Chip size="sm" variant="soft" color={color}>
                      {jobStates[job.state] ?? job.state}
                    </Chip>
                    {job.state === 'retry' && (
                      <small className="retry-at">{shortDate(job.nextRunAt)} 重试</small>
                    )}
                    {retryable && (
                      <Button size="sm" variant="tertiary" onPress={() => onRetry(job.jobId)}>
                        重试
                      </Button>
                    )}
                  </div>
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Content>
    </Table>
  );
}
