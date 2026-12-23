import { Link } from "react-router";
import { Button } from "../components/ui/Button.tsx";
import { PageStub } from "./PageStub.tsx";

export function DongPhuPage() {
  return (
    <div>
      <PageStub title="Động phủ" />
      <div className="px-5">
        {/* Tạm thời vào thẳng Thanh Vân Sơn bằng Kiếm tu; màn chọn giới và tu sĩ làm ở T13. */}
        <Link to="/run" className="contents">
          <Button variant="primary" className="w-full">
            Vào trận
          </Button>
        </Link>
      </div>
    </div>
  );
}
