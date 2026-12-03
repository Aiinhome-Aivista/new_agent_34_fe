import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { apiClient } from '../api/client';
import type { BatchIngestionJob } from '../api/client';

export type TaskType = 'batch_ingest' | 'document_upload';
export type TaskStatus = 'idle' | 'running' | 'completed' | 'error';

export interface IngestionTask {
  id: string;
  type: TaskType;
  title: string;
  status: TaskStatus;
  progress: number; // 0 to 100
  current: number;
  total: number;
  unit: string; // 'records' | 'chunks'
  message: string;
  itemId?: string;
  startTime: number;
  completedTime?: number;
  result?: any;
  error?: string;
}

export interface DocumentUploadMetadata {
  document_key: string;
  title: string;
  category: string;
  action_impact: string;
  version: string;
  description: string;
}

interface TaskProgressContextType {
  activeTask: IngestionTask | null;
  taskHistory: IngestionTask[];
  isDockMinimized: boolean;
  setIsDockMinimized: (minimized: boolean) => void;
  isDockVisible: boolean;
  setIsDockVisible: (visible: boolean) => void;
  startBatchIngest: (file: File, autoInvestigate: boolean) => Promise<any>;
  startDocumentUpload: (file: File, metadata: DocumentUploadMetadata) => Promise<any>;
  dismissTask: (taskId?: string) => void;
  latestBatchResult: BatchIngestionJob | null;
  setLatestBatchResult: (res: BatchIngestionJob | null) => void;
  latestDocResult: any | null;
  setLatestDocResult: (res: any | null) => void;
  navigateToTab?: (tab: string, caseId?: string) => void;
}

const TaskProgressContext = createContext<TaskProgressContextType | undefined>(undefined);

function mapBatchJobToTask(job: BatchIngestionJob): IngestionTask {
  const status: TaskStatus =
    job.status === 'COMPLETED' || job.status === 'EMPTY'
      ? 'completed'
      : job.status === 'FAILED'
      ? 'error'
      : 'running';

  const casesCount = job.triggered_cases?.length || 0;
  const fallbackMsg =
    status === 'completed'
      ? `Ingestion complete! ${job.ingested_count || job.total_rows} records processed, ${casesCount} cases created.`
      : job.status_message || job.message || `Processing ${job.filename}...`;

  return {
    id: job.id,
    type: 'batch_ingest',
    title: job.filename,
    status,
    progress: job.progress_percent ?? job.percent ?? 0,
    current: job.processed_rows ?? job.current ?? 0,
    total: job.total_rows ?? job.total ?? 0,
    unit: 'records',
    message: job.status_message || job.message || fallbackMsg,
    itemId: job.current_item_id || undefined,
    startTime: job.started_at ? new Date(job.started_at).getTime() : Date.now(),
    completedTime: job.completed_at ? new Date(job.completed_at).getTime() : undefined,
    result: job,
    error: job.error_message || undefined,
  };
}

export const TaskProgressProvider: React.FC<{
  children: React.ReactNode;
  onNavigate?: (tab: string, caseId?: string) => void;
}> = ({ children, onNavigate }) => {
  const [activeTask, setActiveTask] = useState<IngestionTask | null>(null);
  const [taskHistory, setTaskHistory] = useState<IngestionTask[]>([]);
  const [isDockMinimized, setIsDockMinimized] = useState<boolean>(false);
  const [isDockVisible, setIsDockVisible] = useState<boolean>(false);

  const [latestBatchResult, setLatestBatchResult] = useState<BatchIngestionJob | null>(null);
  const [latestDocResult, setLatestDocResult] = useState<any | null>(null);

  const activeTaskRef = useRef<IngestionTask | null>(null);
  activeTaskRef.current = activeTask;

  const pollTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const stopBatchPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const attachBatchJobPolling = useCallback(
    (initialJob: BatchIngestionJob, showDock: boolean): Promise<BatchIngestionJob> => {
      stopBatchPolling();

      const initialTask = mapBatchJobToTask(initialJob);
      setActiveTask(initialTask);
      setLatestBatchResult(initialJob);
      if (showDock) {
        setIsDockVisible(true);
        setIsDockMinimized(false);
      }

      if (initialTask.status !== 'running') {
        setTaskHistory((prev) => [initialTask, ...prev.filter((t) => t.id !== initialTask.id)]);
        if (initialTask.status === 'error') {
          return Promise.reject(new Error(initialJob.error_message || 'Batch ingestion failed.'));
        }
        return Promise.resolve(initialJob);
      }

      return new Promise<BatchIngestionJob>((resolve, reject) => {
        const pollOnce = async () => {
          if (!isMountedRef.current) {
            stopBatchPolling();
            return;
          }
          try {
            const updatedJob = await apiClient.getBatchJobDetails(initialJob.id);
            if (!isMountedRef.current) return;

            const updatedTask = mapBatchJobToTask(updatedJob);
            setActiveTask(updatedTask);
            setLatestBatchResult(updatedJob);

            if (updatedTask.status === 'completed') {
              stopBatchPolling();
              setTaskHistory((prev) => [updatedTask, ...prev.filter((t) => t.id !== updatedTask.id)]);
              resolve(updatedJob);
            } else if (updatedTask.status === 'error') {
              stopBatchPolling();
              setTaskHistory((prev) => [updatedTask, ...prev.filter((t) => t.id !== updatedTask.id)]);
              reject(new Error(updatedJob.error_message || 'Batch ingestion failed.'));
            }
          } catch (pollErr) {
            console.warn('Batch job polling note:', pollErr);
          }
        };

        pollTimerRef.current = window.setInterval(pollOnce, 1500);
      });
    },
    [stopBatchPolling]
  );

  // Hydrate active or latest batch job for the authenticated user on mount (post-login recovery)
  useEffect(() => {
    isMountedRef.current = true;
    let cancelled = false;

    const hydrateBatchState = async () => {
      try {
        const { job } = await apiClient.getActiveOrLatestBatchJob({
          source_type: 'MANUAL_UPLOAD',
          scope: 'mine',
        });
        if (cancelled || !job) return;

        if (job.status === 'PENDING' || job.status === 'PROCESSING') {
          attachBatchJobPolling(job, true).catch((err) => {
            console.warn('Resumed batch job ended with error:', err);
          });
        } else {
          setLatestBatchResult(job);
          const restoredTask = mapBatchJobToTask(job);
          setTaskHistory((prev) => [restoredTask, ...prev.filter((t) => t.id !== restoredTask.id)]);
        }
      } catch (err) {
        console.warn('Could not hydrate batch ingestion state:', err);
      }
    };

    hydrateBatchState();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      stopBatchPolling();
    };
  }, [attachBatchJobPolling, stopBatchPolling]);

  // Dismiss a task from dock
  const dismissTask = useCallback((taskId?: string) => {
    if (!taskId || activeTaskRef.current?.id === taskId) {
      setIsDockVisible(false);
      // Keep in history, but clear active
      if (activeTaskRef.current) {
        setTaskHistory((prev) => [activeTaskRef.current!, ...prev.filter((t) => t.id !== activeTaskRef.current!.id)]);
      }
      setTimeout(() => {
        setActiveTask(null);
      }, 300);
    }
  }, []);

  // 1. Batch Excel/CSV Ingestion Flow (persisted background job + polling)
  const startBatchIngest = useCallback(
    async (file: File, autoInvestigate: boolean): Promise<any> => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('auto_investigate', autoInvestigate.toString());

      const job = await apiClient.startBatchJob(formData);
      return attachBatchJobPolling(job, true);
    },
    [attachBatchJobPolling]
  );

  // 2. Private Knowledge Base Document Upload Flow
  const startDocumentUpload = useCallback(
    async (file: File, metadata: DocumentUploadMetadata): Promise<any> => {
      const taskId = `doc_${Date.now()}`;
      const newTask: IngestionTask = {
        id: taskId,
        type: 'document_upload',
        title: metadata.title || file.name,
        status: 'running',
        progress: 10,
        current: 0,
        total: 0,
        unit: 'chunks',
        message: `Extracting text from ${file.name}...`,
        startTime: Date.now(),
      };

      setActiveTask(newTask);
      setIsDockVisible(true);
      setIsDockMinimized(false);

      const formData = new FormData();
      formData.append('file', file);
      formData.append('document_key', metadata.document_key.trim().toUpperCase());
      formData.append('title', metadata.title.trim());
      formData.append('category', metadata.category);
      formData.append('action_impact', metadata.action_impact);
      formData.append('version', metadata.version.trim() || '1.0');
      formData.append('description', metadata.description.trim());

      try {
        const result = await apiClient.uploadKnowledgeDocumentStream(formData, (update) => {
          setActiveTask((prev) => {
            if (!prev || prev.id !== taskId) return prev;
            const current = update.current !== undefined ? update.current : prev.current;
            const total = update.total !== undefined ? update.total : prev.total;
            const percent = update.percent !== undefined ? update.percent : prev.progress;
            const message = update.message || prev.message;
            const itemId = update.item_id || prev.itemId;

            return {
              ...prev,
              progress: percent,
              current,
              total,
              message,
              itemId,
            };
          });
        });

        const indexedChunks = result.chunks_indexed || 0;
        const completionMessage = `Indexed "${result.title || metadata.title}" (${indexedChunks} vector chunks in ChromaDB).`;

        const completedTask: IngestionTask = {
          ...newTask,
          status: 'completed',
          progress: 100,
          current: indexedChunks,
          total: indexedChunks,
          message: completionMessage,
          completedTime: Date.now(),
          result,
        };

        setActiveTask(completedTask);
        setLatestDocResult(result);
        setTaskHistory((prev) => [completedTask, ...prev.filter((t) => t.id !== taskId)]);

        return result;
      } catch (err: any) {
        const errorMsg = err.message || 'Document upload & vector indexing failed.';
        const failedTask: IngestionTask = {
          ...newTask,
          status: 'error',
          error: errorMsg,
          message: `Error: ${errorMsg}`,
          completedTime: Date.now(),
        };

        setActiveTask(failedTask);
        setTaskHistory((prev) => [failedTask, ...prev.filter((t) => t.id !== taskId)]);
        throw err;
      }
    },
    []
  );

  return (
    <TaskProgressContext.Provider
      value={{
        activeTask,
        taskHistory,
        isDockMinimized,
        setIsDockMinimized,
        isDockVisible,
        setIsDockVisible,
        startBatchIngest,
        startDocumentUpload,
        dismissTask,
        latestBatchResult,
        setLatestBatchResult,
        latestDocResult,
        setLatestDocResult,
        navigateToTab: onNavigate,
      }}
    >
      {children}
    </TaskProgressContext.Provider>
  );
};

export const useTaskProgress = () => {
  const context = useContext(TaskProgressContext);
  if (!context) {
    throw new Error('useTaskProgress must be used within a TaskProgressProvider');
  }
  return context;
};
