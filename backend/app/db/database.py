from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from app.core.config import settings

_client: AsyncIOMotorClient | None = None
_db: AsyncIOMotorDatabase | None = None


async def connect_to_mongo() -> None:
    global _client, _db
    _client = AsyncIOMotorClient(settings.MONGODB_URI, serverSelectionTimeoutMS=5000)
    _db = _client[settings.MONGODB_DB]

    # Verify connectivity and create indexes for all collections
    await _client.admin.command("ping")

    await _db["users"].create_index("email", unique=True)
    await _db["resumes"].create_index([("user_id", 1), ("updated_at", -1)])
    await _db["resume_versions"].create_index([("resume_id", 1), ("version_number", -1)])
    await _db["resume_versions"].create_index([("user_id", 1), ("created_at", -1)])
    await _db["ats_analyses"].create_index([("user_id", 1), ("created_at", -1)])
    await _db["ats_analyses"].create_index([("resume_id", 1), ("created_at", -1)])
    await _db["job_descriptions"].create_index([("user_id", 1), ("created_at", -1)])


async def close_mongo() -> None:
    global _client, _db
    if _client is not None:
        _client.close()
    _client = None
    _db = None


def get_db() -> AsyncIOMotorDatabase:
    if _db is None:
        raise RuntimeError("Database has not been initialized.")
    return _db
