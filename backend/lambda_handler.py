from mangum import Mangum

from .main import app


def handler(event, context):
    # Mangum sets up the invoking thread's loop. Reuse the application and FAISS index.
    return Mangum(app, lifespan="off")(event, context)
