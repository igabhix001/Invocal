import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MailCheck } from "lucide-react";

const VerifyEmail = () => (
  <div className="min-h-screen bg-background flex items-center justify-center p-4">
    <div className="w-full max-w-md text-center space-y-4">
      <MailCheck className="h-16 w-16 text-primary mx-auto" />
      <h1 className="text-2xl font-bold font-display">Verify Your Email</h1>
      <p className="text-muted-foreground">
        We sent you a verification email. Please check your inbox and click the link to activate your account.
        If you don't see it, check your spam folder.
      </p>
      <Link to="/auth">
        <Button variant="outline">Back to Sign In</Button>
      </Link>
    </div>
  </div>
);

export default VerifyEmail;
