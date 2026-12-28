"""Deadlines shared by the API, the worker and the final payment transaction."""
from datetime import datetime, timedelta, timezone

QUEUE_SECONDS = 60
WORKER_SOFT_SECONDS = 330
WORKER_HARD_SECONDS = 360
RUN_SECONDS = QUEUE_SECONDS + WORKER_HARD_SECONDS
QUEUE_TIMEOUT = f"No worker accepted the run within {QUEUE_SECONDS}s. Check Celery and RabbitMQ."
RUN_TIMEOUT = "Reconciliation timed out. No payment changes committed."


def is_expired(job) -> bool:
    """Check elapsed time from enqueue, including when a worker disappears."""
    limit = {"queued": QUEUE_SECONDS, "running": RUN_SECONDS}.get(job.status)
    if limit is None:
        return False
    created = job.created_at
    if created.tzinfo is None:  # SQLite returns naive UTC timestamps.
        created = created.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) >= created + timedelta(seconds=limit)


def expire_if_due(job) -> bool:
    """Called under the same row lock used to claim, cancel or complete a run."""
    if not is_expired(job):
        return False
    job.phase = QUEUE_TIMEOUT if job.status == "queued" else RUN_TIMEOUT
    job.status = "failed"
    return True
