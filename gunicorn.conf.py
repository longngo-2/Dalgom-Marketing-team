"""Check the shop's existing Page authorization once when the Render worker is ready."""
import os

def post_worker_init(worker):
    if os.environ.get('RENDER') and os.environ.get('FACEBOOK_PAGE_ACCESS_TOKEN'):
        from app import _fb_snapshot
        _fb_snapshot()
