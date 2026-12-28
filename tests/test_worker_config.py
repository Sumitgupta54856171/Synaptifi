"""Local and Docker workers share a queue and resolve uploads under their own root."""
from urllib.parse import urlsplit

import pytest

from backend.workers import config


def test_local_and_container_brokers(monkeypatch):
    monkeypatch.delenv("CELERY_BROKER_URL", raising=False)
    monkeypatch.delenv("RABBITMQ_HOST", raising=False)
    monkeypatch.setenv("RABBITMQ_DEFAULT_USER", "app")
    monkeypatch.setenv("RABBITMQ_DEFAULT_PASS", "example#@:/")
    monkeypatch.setenv("RABBITMQ_PORT", "5679")
    parsed = urlsplit(config.broker_url())
    assert (parsed.hostname, parsed.port) == ("127.0.0.1", 5679)
    assert parsed.password == "example%23%40%3A%2F"
    monkeypatch.setenv("RABBITMQ_HOST", "rabbitmq")
    monkeypatch.setenv("RABBITMQ_PORT", "5672")
    assert urlsplit(config.broker_url()).hostname == "rabbitmq"
    monkeypatch.setenv("CELERY_BROKER_URL", "amqp://custom//")
    assert config.broker_url() == "amqp://custom//"


def test_worker_uses_only_shared_uploads(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "TEMP_DIR", tmp_path)
    upload = tmp_path / "invoice.csv"
    upload.write_text("Vendor,Amount")
    assert config.upload_path("invoice.csv") == str(upload)
    assert config.upload_path("/host/temp/invoice.csv") == str(upload)
    (tmp_path / "linked.csv").symlink_to(upload)
    for invalid in ("../missing.csv", "linked.csv", "..", ""):
        with pytest.raises(FileNotFoundError):
            config.upload_path(invalid)
