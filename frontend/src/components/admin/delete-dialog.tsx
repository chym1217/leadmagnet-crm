"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { Dialog } from "./dialog";
import { FormAlert } from "./form-error";
import { useToast } from "./toast";

type Props = {
  target: "캠페인" | "템플릿";
  name: string;
  /** 삭제할 수 없는 조건. 있으면 조건만 표시. 서버도 삭제하기 전에 다시 확인 */
  blocked?: string | null;
  /** 삭제한 뒤 이동할 목록 */
  listPath: string;
  onDelete: () => Promise<void>;
  onClose: () => void;
  /** 함께 삭제되는 것 */
  children: React.ReactNode;
};

const statusOf = (error: Error | null) => (error instanceof ApiError ? error.status : null);

/** 삭제하기 전에 확인하는 창 */
export function DeleteDialog({ target, name, blocked, listPath, onDelete, onClose, children }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const remove = useMutation({
    mutationFn: onDelete,
    onSuccess: () => leave(`${target}을 삭제했습니다.`),
    onError: (error) => {
      if (statusOf(error) === 404) leave(`${target}은 이미 삭제되었습니다.`);
      // 창을 연 사이에 공개하거나 신청이 들어온 경우이므로 뒤의 화면도 다시 조회
      if (statusOf(error) === 409) void queryClient.invalidateQueries();
    },
  });

  function leave(message: string) {
    // 이전에 조회한 목록과 통계에 삭제한 항목이 잠시 보이지 않도록 정리
    queryClient.removeQueries({ type: "inactive" });
    toast({ name, message });
    router.replace(listPath);
  }

  const missing = statusOf(remove.error) === 404;
  // 목록으로 이동하는 동안 다시 누르지 않도록 유지
  const pending = remove.isPending || remove.isSuccess || missing;
  const reason = blocked ?? (statusOf(remove.error) === 409 ? remove.error?.message : null);

  if (reason) {
    return (
      <Dialog title={`삭제할 수 없는 ${target}입니다`} onClose={onClose}>
        <p className="mt-2 text-muted-foreground">{reason}</p>
        <div className="mt-5 flex justify-end">
          <Button autoFocus onClick={onClose}>
            확인
          </Button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title={`${target}을 삭제할까요?`} onClose={onClose}>
      <FormAlert className="mt-3">{!missing && remove.error?.message}</FormAlert>
      <div className="mt-2 text-muted-foreground">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button disabled={pending} onClick={() => remove.mutate()}>
          {pending ? "삭제하는 중" : "삭제"}
        </Button>
      </div>
    </Dialog>
  );
}
