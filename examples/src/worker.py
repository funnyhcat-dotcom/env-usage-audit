import os

queue = os.getenv("QUEUE_URL")
region = os.environ["AWS_REGION"]
print(queue, region)
