import { describe, expect, it } from "vitest";
import { Auth } from "../src/auth.ts";

describe("phiên đăng nhập", () => {
  const auth = new Auth("mat-khau-thu");

  it("token tự ký kiểm tra được, sửa một ký tự là hỏng", () => {
    const { token } = auth.issue(0);
    expect(auth.verify(token, 1000)).toBe(true);
    const [exp, sig] = token.split(".");
    expect(auth.verify(`${Number(exp) + 1}.${sig}`, 1000)).toBe(false);
    expect(auth.verify(`${exp}.${sig?.slice(0, -1)}x`, 1000)).toBe(false);
    expect(auth.verify(undefined, 1000)).toBe(false);
    expect(auth.verify("rác", 1000)).toBe(false);
  });

  it("đổi mật khẩu thì phiên cũ hết hiệu lực", () => {
    const { token } = auth.issue(0);
    expect(new Auth("mat-khau-moi").verify(token, 1000)).toBe(false);
  });

  it("so mật khẩu", () => {
    expect(auth.checkPassword("mat-khau-thu")).toBe(true);
    expect(auth.checkPassword("mat-khau-th")).toBe(false);
  });
});
