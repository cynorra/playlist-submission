class ApiNoStoreMiddleware:
    """Private API responses may contain identity, submission and message data."""
    def __init__(self,get_response): self.get_response=get_response
    def __call__(self,request):
        response=self.get_response(request)
        if request.path.startswith("/api/"):
            response["Cache-Control"]="private, no-store"
        return response
