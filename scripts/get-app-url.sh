#!/usr/bin/env bash
# Get the public URL of the running ECS Fargate task
set -euo pipefail

CLUSTER="product-catalog-cluster"
SERVICE="product-catalog-service"
REGION="${AWS_REGION:-us-east-1}"
PORT=3000

echo "Fetching running task..."

TASK_ARN=$(aws ecs list-tasks \
  --cluster "$CLUSTER" \
  --service-name "$SERVICE" \
  --desired-status RUNNING \
  --region "$REGION" \
  --query 'taskArns[0]' \
  --output text)

if [ "$TASK_ARN" = "None" ] || [ -z "$TASK_ARN" ]; then
  echo "ERROR: No running tasks found for service $SERVICE"
  exit 1
fi

echo "Task: $TASK_ARN"

ENI_ID=$(aws ecs describe-tasks \
  --cluster "$CLUSTER" \
  --tasks "$TASK_ARN" \
  --region "$REGION" \
  --query 'tasks[0].attachments[0].details[?name==`networkInterfaceId`].value' \
  --output text)

PUBLIC_IP=$(aws ec2 describe-network-interfaces \
  --network-interface-ids "$ENI_ID" \
  --region "$REGION" \
  --query 'NetworkInterfaces[0].Association.PublicIp' \
  --output text)

echo ""
echo "========================================="
echo "  App URL:     http://${PUBLIC_IP}:${PORT}"
echo "  Health:      http://${PUBLIC_IP}:${PORT}/health"
echo "  Products:    http://${PUBLIC_IP}:${PORT}/products"
echo "========================================="
